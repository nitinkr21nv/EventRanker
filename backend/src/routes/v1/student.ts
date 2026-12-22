import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { env, integrationStatus } from "../../config/env.js";
import { requireAuth } from "../../middleware/auth.js";
import { isSafeHttpUrl } from "../../utils/safeFetch.js";

export const studentRouter = Router();

const MAX_CERT_BYTES = 2 * 1024 * 1024; // 2 MB strict cap matching Postgres & Storage bucket
const ALLOWED_MIME = ["application/pdf", "image/png", "image/jpeg"] as const;

function userHeaders(token: string) {
  return {
    apikey: env.SUPABASE_ANON_KEY,
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}

function serviceHeaders() {
  return {
    apikey: env.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    "Content-Type": "application/json",
  };
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/\.{2,}/g, "_").slice(0, 80) || "certificate.pdf";
}

// ----------------------------------------------------------------------------
// 1. BOOKMARKS (owner RLS)
// ----------------------------------------------------------------------------
const bookmarkSchema = z.object({ event_id: z.string().uuid() });

studentRouter.get("/student/bookmarks", requireAuth, async (req, res) => {
  const user = req.user!;
  const r = await fetch(
    `${env.SUPABASE_URL}/rest/v1/bookmarks?user_id=eq.${encodeURIComponent(
      user.id
    )}&select=event_id,created_at&order=created_at.desc`,
    { headers: userHeaders(user.accessToken) }
  );
  if (!r.ok) {
    res.status(502).json({ error: "bookmarks_fetch_failed", requestId: req.requestId });
    return;
  }
  const items = (await r.json()) as unknown[];
  res.json({ count: items.length, items, requestId: req.requestId });
});

studentRouter.post("/student/bookmarks", requireAuth, async (req, res) => {
  const parsed = bookmarkSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "validation_error", details: parsed.error.flatten(), requestId: req.requestId });
    return;
  }
  const user = req.user!;
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/bookmarks`, {
    method: "POST",
    headers: { ...userHeaders(user.accessToken), Prefer: "resolution=ignore-duplicates,return=representation" },
    body: JSON.stringify({ user_id: user.id, event_id: parsed.data.event_id }),
  });
  if (!r.ok) {
    res.status(400).json({ error: "bookmark_insert_failed", requestId: req.requestId });
    return;
  }
  res.status(201).json({ ok: true, event_id: parsed.data.event_id, requestId: req.requestId });
});

studentRouter.delete("/student/bookmarks/:eventId", requireAuth, async (req, res) => {
  const user = req.user!;
  const eventId = String(req.params.eventId).trim();
  const r = await fetch(
    `${env.SUPABASE_URL}/rest/v1/bookmarks?user_id=eq.${encodeURIComponent(
      user.id
    )}&event_id=eq.${encodeURIComponent(eventId)}`,
    { method: "DELETE", headers: userHeaders(user.accessToken) }
  );
  if (!r.ok) {
    res.status(400).json({ error: "bookmark_delete_failed", requestId: req.requestId });
    return;
  }
  res.json({ ok: true, requestId: req.requestId });
});

// ----------------------------------------------------------------------------
// 2. PARTICIPATIONS / APPLICATIONS (owner RLS, ON DELETE RESTRICT retention)
// ----------------------------------------------------------------------------
const participationCreateSchema = z.object({
  event_id: z.string().uuid(),
  team_name: z.string().trim().max(120).optional(),
  role_in_team: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(500).optional(),
});

const participationUpdateSchema = z.object({
  status: z.enum(["applied", "shortlisted", "registered", "submitted", "completed", "withdrawn"]).optional(),
  team_name: z.string().trim().max(120).optional(),
  submission_url: z
    .string()
    .url()
    .max(300)
    .refine(isSafeHttpUrl, "Only http:// or https:// URLs are allowed.")
    .optional()
    .nullable(),
  outcome: z.string().trim().max(200).optional().nullable(),
});

studentRouter.get("/student/participations", requireAuth, async (req, res) => {
  const user = req.user!;
  const r = await fetch(
    `${env.SUPABASE_URL}/rest/v1/participations?user_id=eq.${encodeURIComponent(
      user.id
    )}&select=id,event_id,status,team_name,role_in_team,submission_url,outcome,applied_at,completed_at&order=applied_at.desc`,
    { headers: userHeaders(user.accessToken) }
  );
  if (!r.ok) {
    res.status(502).json({ error: "participations_fetch_failed", requestId: req.requestId });
    return;
  }
  const items = (await r.json()) as unknown[];
  res.json({ count: items.length, items, requestId: req.requestId });
});

studentRouter.post("/student/participations", requireAuth, async (req, res) => {
  const parsed = participationCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "validation_error", details: parsed.error.flatten(), requestId: req.requestId });
    return;
  }
  const user = req.user!;
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/participations`, {
    method: "POST",
    headers: { ...userHeaders(user.accessToken), Prefer: "return=representation" },
    body: JSON.stringify({
      user_id: user.id,
      college_id: user.collegeId,
      event_id: parsed.data.event_id,
      team_name: parsed.data.team_name ?? null,
      role_in_team: parsed.data.role_in_team ?? null,
      notes: parsed.data.notes ?? null,
      status: "applied",
    }),
  });
  if (!r.ok) {
    res.status(400).json({ error: "participation_create_failed", message: "Could not record participation (may already exist).", requestId: req.requestId });
    return;
  }
  const rows = (await r.json()) as unknown[];
  res.status(201).json({ participation: rows[0] ?? null, requestId: req.requestId });
});

studentRouter.patch("/student/participations/:id", requireAuth, async (req, res) => {
  const parsed = participationUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "validation_error", requestId: req.requestId });
    return;
  }
  const user = req.user!;
  const id = String(req.params.id).trim();
  const r = await fetch(
    `${env.SUPABASE_URL}/rest/v1/participations?id=eq.${encodeURIComponent(
      id
    )}&user_id=eq.${encodeURIComponent(user.id)}`,
    {
      method: "PATCH",
      headers: { ...userHeaders(user.accessToken), Prefer: "return=representation" },
      body: JSON.stringify(parsed.data),
    }
  );
  if (!r.ok) {
    res.status(400).json({ error: "participation_update_failed", requestId: req.requestId });
    return;
  }
  const rows = (await r.json()) as unknown[];
  if (!rows[0]) {
    res.status(404).json({ error: "not_found", requestId: req.requestId });
    return;
  }
  res.json({ participation: rows[0], requestId: req.requestId });
});

// ----------------------------------------------------------------------------
// 3. TEAM FINDER & REQUESTS (authenticated)
// ----------------------------------------------------------------------------
const teamPostSchema = z.object({
  event_id: z.string().uuid(),
  title: z.string().trim().min(4).max(140),
  description: z.string().trim().max(500).optional().default(""),
  looking_for_skills: z.array(z.string().trim().min(1).max(32)).max(12).optional().default([]),
  open_slots: z.coerce.number().int().min(1).max(10).optional().default(2),
});

studentRouter.get("/teams", requireAuth, async (req, res) => {
  const user = req.user!;
  const eventFilter =
    typeof req.query.event_id === "string" ? `&event_id=eq.${encodeURIComponent(req.query.event_id)}` : "";
  const r = await fetch(
    `${env.SUPABASE_URL}/rest/v1/team_posts?select=id,event_id,creator_id,title,description,looking_for_skills,open_slots,is_open,created_at${eventFilter}&order=created_at.desc&limit=50`,
    { headers: userHeaders(user.accessToken) }
  );
  if (!r.ok) {
    res.status(502).json({ error: "teams_fetch_failed", requestId: req.requestId });
    return;
  }
  const items = (await r.json()) as unknown[];
  res.json({ count: items.length, items, requestId: req.requestId });
});

studentRouter.post("/teams", requireAuth, async (req, res) => {
  const parsed = teamPostSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "validation_error", details: parsed.error.flatten(), requestId: req.requestId });
    return;
  }
  const user = req.user!;
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/team_posts`, {
    method: "POST",
    headers: { ...userHeaders(user.accessToken), Prefer: "return=representation" },
    body: JSON.stringify({ ...parsed.data, creator_id: user.id, is_open: true }),
  });
  if (!r.ok) {
    res.status(400).json({ error: "team_create_failed", requestId: req.requestId });
    return;
  }
  const rows = (await r.json()) as unknown[];
  res.status(201).json({ team: rows[0] ?? null, requestId: req.requestId });
});

studentRouter.post("/teams/:id/join", requireAuth, async (req, res) => {
  const user = req.user!;
  const teamId = String(req.params.id).trim();
  const roleLabel = typeof req.body?.role_label === "string" ? req.body.role_label.trim().slice(0, 60) : "Member";
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/team_members`, {
    method: "POST",
    headers: { ...userHeaders(user.accessToken), Prefer: "resolution=ignore-duplicates" },
    body: JSON.stringify({ team_post_id: teamId, user_id: user.id, role_label: roleLabel }),
  });
  if (!r.ok) {
    res.status(400).json({ error: "team_join_failed", requestId: req.requestId });
    return;
  }
  res.status(201).json({ ok: true, team_post_id: teamId, requestId: req.requestId });
});

// ----------------------------------------------------------------------------
// 4. ACHIEVEMENTS (read own / same-college admin / platform_admin)
// ----------------------------------------------------------------------------
studentRouter.get("/student/achievements", requireAuth, async (req, res) => {
  const user = req.user!;
  const r = await fetch(
    `${env.SUPABASE_URL}/rest/v1/achievements?user_id=eq.${encodeURIComponent(
      user.id
    )}&select=id,event_id,participation_id,title,category,description,awarded_at&order=awarded_at.desc`,
    { headers: userHeaders(user.accessToken) }
  );
  if (!r.ok) {
    res.status(502).json({ error: "achievements_fetch_failed", requestId: req.requestId });
    return;
  }
  const items = (await r.json()) as unknown[];
  res.json({ count: items.length, items, requestId: req.requestId });
});

// ----------------------------------------------------------------------------
// 5. STUDENT APPROVAL / LEAVE REQUESTS (insert strictly pending)
// ----------------------------------------------------------------------------
const approvalCreateSchema = z.object({
  event_id: z.string().uuid().optional().nullable(),
  kind: z.enum(["hackathon_participation", "duty_leave", "certificate_verification"]),
  reason: z.string().trim().min(5).max(500),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
});

studentRouter.get("/student/approvals", requireAuth, async (req, res) => {
  const user = req.user!;
  const r = await fetch(
    `${env.SUPABASE_URL}/rest/v1/approval_requests?student_id=eq.${encodeURIComponent(
      user.id
    )}&select=id,college_id,event_id,kind,reason,start_date,end_date,status,review_note,reviewed_at,created_at&order=created_at.desc`,
    { headers: userHeaders(user.accessToken) }
  );
  if (!r.ok) {
    res.status(502).json({ error: "approvals_fetch_failed", requestId: req.requestId });
    return;
  }
  const items = (await r.json()) as unknown[];
  res.json({ count: items.length, items, requestId: req.requestId });
});

studentRouter.post("/student/approvals", requireAuth, async (req, res) => {
  const parsed = approvalCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "validation_error", details: parsed.error.flatten(), requestId: req.requestId });
    return;
  }
  const user = req.user!;
  if (!user.collegeId) {
    res.status(400).json({
      error: "college_required",
      message: "Your profile must be linked to a college before submitting approval requests.",
      requestId: req.requestId,
    });
    return;
  }
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/approval_requests`, {
    method: "POST",
    headers: { ...userHeaders(user.accessToken), Prefer: "return=representation" },
    body: JSON.stringify({
      college_id: user.collegeId,
      student_id: user.id,
      event_id: parsed.data.event_id ?? null,
      kind: parsed.data.kind,
      reason: parsed.data.reason,
      start_date: parsed.data.start_date ?? null,
      end_date: parsed.data.end_date ?? null,
      status: "pending",
    }),
  });
  if (!r.ok) {
    res.status(400).json({ error: "approval_create_failed", requestId: req.requestId });
    return;
  }
  const rows = (await r.json()) as unknown[];
  res.status(201).json({ approval: rows[0] ?? null, requestId: req.requestId });
});

// ----------------------------------------------------------------------------
// 6. PRIVATE CERTIFICATES (2 MB max, PDF/PNG/JPEG, SHA-256, short-lived signed URL)
// ----------------------------------------------------------------------------
const certUploadRequestSchema = z.object({
  filename: z.string().trim().min(1).max(120),
  mime_type: z.enum(ALLOWED_MIME),
  byte_size: z.number().int().min(1).max(MAX_CERT_BYTES),
});

const certMetadataSchema = z.object({
  certificate_id: z.string().uuid(),
  title: z.string().trim().min(2).max(140),
  issuer_name: z.string().trim().min(2).max(120),
  storage_path: z.string().trim().min(5).max(300),
  mime_type: z.enum(ALLOWED_MIME),
  byte_size: z.number().int().min(1).max(MAX_CERT_BYTES),
  sha256_checksum: z.string().regex(/^[0-9a-f]{64}$/),
  event_id: z.string().uuid().optional().nullable(),
  participation_id: z.string().uuid().optional().nullable(),
  issued_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
});

studentRouter.get("/student/certificates", requireAuth, async (req, res) => {
  const user = req.user!;
  const r = await fetch(
    `${env.SUPABASE_URL}/rest/v1/certificates?user_id=eq.${encodeURIComponent(
      user.id
    )}&select=id,event_id,participation_id,title,issuer_name,mime_type,byte_size,sha256_checksum,issued_at,verified_by,verified_at,created_at&order=created_at.desc`,
    { headers: userHeaders(user.accessToken) }
  );
  if (!r.ok) {
    res.status(502).json({ error: "certificates_fetch_failed", requestId: req.requestId });
    return;
  }
  const items = (await r.json()) as unknown[];
  res.json({ count: items.length, maxBytes: MAX_CERT_BYTES, items, requestId: req.requestId });
});

studentRouter.post("/student/certificates/upload-url", requireAuth, async (req, res) => {
  if (!integrationStatus.supabaseAdminConfigured) {
    res.status(503).json({ error: "storage_unconfigured", requestId: req.requestId });
    return;
  }
  const parsed = certUploadRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "validation_error",
      message: "Certificates must be PDF, PNG, or JPEG and at most 2 MB.",
      requestId: req.requestId,
    });
    return;
  }

  const user = req.user!;
  const certId = randomUUID();
  const safeName = sanitizeFilename(parsed.data.filename);
  const storagePath = `${user.id}/${certId}/${safeName}`;

  const r = await fetch(
    `${env.SUPABASE_URL}/storage/v1/object/upload/sign/certificates/${storagePath}`,
    {
      method: "POST",
      headers: serviceHeaders(),
      body: JSON.stringify({}),
    }
  );
  if (!r.ok) {
    res.status(502).json({ error: "signed_upload_url_failed", requestId: req.requestId });
    return;
  }
  const json = (await r.json()) as { url?: string; token?: string };
  res.json({
    certificate_id: certId,
    storage_path: storagePath,
    bucket: "certificates",
    maxBytes: MAX_CERT_BYTES,
    signedUploadUrl: json.url ? `${env.SUPABASE_URL}/storage/v1${json.url}` : null,
    token: json.token ?? null,
    requestId: req.requestId,
  });
});

studentRouter.post("/student/certificates", requireAuth, async (req, res) => {
  const parsed = certMetadataSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "validation_error", details: parsed.error.flatten(), requestId: req.requestId });
    return;
  }

  const user = req.user!;
  // Enforce owner path prefix & reject path traversal before hitting Postgres
  if (
    parsed.data.storage_path.includes("..") ||
    !parsed.data.storage_path.startsWith(`${user.id}/${parsed.data.certificate_id}/`)
  ) {
    res.status(403).json({
      error: "invalid_storage_path",
      message: "Certificate path must belong to the authenticated owner.",
      requestId: req.requestId,
    });
    return;
  }

  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/certificates`, {
    method: "POST",
    headers: { ...userHeaders(user.accessToken), Prefer: "return=representation" },
    body: JSON.stringify({
      id: parsed.data.certificate_id,
      user_id: user.id,
      title: parsed.data.title,
      issuer_name: parsed.data.issuer_name,
      storage_bucket: "certificates",
      storage_path: parsed.data.storage_path,
      mime_type: parsed.data.mime_type,
      byte_size: parsed.data.byte_size,
      sha256_checksum: parsed.data.sha256_checksum,
      event_id: parsed.data.event_id ?? null,
      participation_id: parsed.data.participation_id ?? null,
      issued_at: parsed.data.issued_at ?? null,
    }),
  });
  if (!r.ok) {
    res.status(400).json({ error: "certificate_create_failed", requestId: req.requestId });
    return;
  }
  const rows = (await r.json()) as unknown[];
  res.status(201).json({ certificate: rows[0] ?? null, requestId: req.requestId });
});

studentRouter.get("/student/certificates/:id/signed-url", requireAuth, async (req, res) => {
  const user = req.user!;
  const certId = String(req.params.id).trim();

  // Check access strictly using the CALLER'S JWT so RLS verifies owner / same-college admin / platform_admin
  const metaRes = await fetch(
    `${env.SUPABASE_URL}/rest/v1/certificates?id=eq.${encodeURIComponent(
      certId
    )}&select=id,storage_path,storage_bucket&limit=1`,
    { headers: userHeaders(user.accessToken) }
  );
  const rows = metaRes.ok
    ? ((await metaRes.json()) as Array<{ id: string; storage_path: string }>)
    : [];
  if (!rows[0]) {
    res.status(404).json({
      error: "not_found_or_forbidden",
      message: "Certificate not found or access denied.",
      requestId: req.requestId,
    });
    return;
  }

  // Issue short-lived signed URL (120 seconds) via private Storage API
  const signRes = await fetch(
    `${env.SUPABASE_URL}/storage/v1/object/sign/certificates/${rows[0].storage_path}`,
    {
      method: "POST",
      headers: serviceHeaders(),
      body: JSON.stringify({ expiresIn: 120 }),
    }
  );
  if (!signRes.ok) {
    res.status(502).json({ error: "signed_url_failed", requestId: req.requestId });
    return;
  }
  const signJson = (await signRes.json()) as { signedURL?: string };
  res.json({
    signedUrl: signJson.signedURL ? `${env.SUPABASE_URL}/storage/v1${signJson.signedURL}` : null,
    expiresInSeconds: 120,
    requestId: req.requestId,
  });
});
