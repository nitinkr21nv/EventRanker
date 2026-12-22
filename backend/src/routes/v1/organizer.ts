import { Router } from "express";
import { z } from "zod";
import { env } from "../../config/env.js";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { isSafeHttpUrl } from "../../utils/safeFetch.js";
import {
  buildDedupFingerprint,
  normalizeUrl,
  resolveLifecycle,
  sha256Hex,
  slugify,
} from "../../services/discoveryUtils.js";

export const organizerRouter = Router();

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

const organizerEventCreateSchema = z.object({
  title: z.string().trim().min(4).max(160),
  organizer_name: z.string().trim().min(2).max(120),
  canonical_url: z
    .string()
    .url()
    .max(300)
    .refine(isSafeHttpUrl, "Only http:// or https:// URLs are allowed."),
  summary: z.string().trim().min(10).max(400),
  description: z.string().trim().max(2500).optional().default(""),
  mode: z.enum(["online", "offline", "hybrid"]).default("online"),
  location: z.string().trim().max(160).optional().nullable(),
  registration_deadline: z.string().optional().nullable(),
  starts_at: z.string().optional().nullable(),
  ends_at: z.string().optional().nullable(),
  eligibility_text: z.string().trim().max(400).optional().nullable(),
  prize_pool_text: z.string().trim().max(200).optional().nullable(),
  required_skills: z.array(z.string().trim().min(1).max(40)).max(15).optional().default([]),
  tags: z.array(z.string().trim().min(1).max(32)).max(12).optional().default([]),
});

const organizerEventPatchSchema = organizerEventCreateSchema.partial().omit({ canonical_url: true });

organizerRouter.get(
  "/organizer/events",
  requireAuth,
  requireRole("organizer", "platform_admin"),
  async (req, res) => {
    const user = req.user!;
    const filter =
      user.role === "organizer" ? `&created_by=eq.${encodeURIComponent(user.id)}` : "";
    const r = await fetch(
      `${env.SUPABASE_URL}/rest/v1/events?select=id,slug,title,organizer_name,canonical_url,summary,mode,location,registration_deadline,starts_at,ends_at,eligibility_text,prize_pool_text,required_skills,tags,lifecycle_status,verification_status,credibility_score,created_at,updated_at${filter}&order=created_at.desc&limit=50`,
      { headers: userHeaders(user.accessToken) }
    );
    if (!r.ok) {
      res.status(502).json({ error: "organizer_events_fetch_failed", requestId: req.requestId });
      return;
    }
    const items = (await r.json()) as unknown[];
    res.json({ count: items.length, items, requestId: req.requestId });
  }
);

organizerRouter.post(
  "/organizer/events",
  requireAuth,
  requireRole("organizer", "platform_admin"),
  async (req, res) => {
    const parsed = organizerEventCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "validation_error",
        message: "Please check required event fields.",
        details: parsed.error.flatten().fieldErrors,
        requestId: req.requestId,
      });
      return;
    }

    const user = req.user!;
    const d = parsed.data;
    const normalized = normalizeUrl(d.canonical_url);
    const hash = sha256Hex(normalized);
    const slug = `${slugify(d.title, 56)}-${hash.slice(0, 8)}`;
    const fp = buildDedupFingerprint(d.title, d.organizer_name, d.starts_at ?? null);
    const lifecycle = resolveLifecycle(d.registration_deadline ?? null, d.ends_at ?? null);

    // Strictly forces pending verification, null credibility score, is_demo=false
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/events`, {
      method: "POST",
      headers: { ...userHeaders(user.accessToken), Prefer: "return=representation" },
      body: JSON.stringify({
        title: d.title,
        slug,
        organizer_name: d.organizer_name,
        canonical_url: normalized,
        canonical_url_hash: hash,
        dedup_fingerprint: fp,
        summary: d.summary,
        description: d.description,
        mode: d.mode,
        location: d.location ?? null,
        registration_deadline: d.registration_deadline || null,
        starts_at: d.starts_at || null,
        ends_at: d.ends_at || null,
        eligibility_text: d.eligibility_text ?? null,
        prize_pool_text: d.prize_pool_text ?? null,
        required_skills: d.required_skills,
        tags: d.tags,
        lifecycle_status: lifecycle,
        verification_status: "pending",
        credibility_score: null,
        is_demo: false,
        created_by: user.id,
      }),
    });

    if (!r.ok) {
      const errText = await r.text();
      res.status(400).json({
        error: "organizer_event_create_failed",
        message: errText.includes("duplicate")
          ? "An event with this canonical URL already exists."
          : "Could not submit event.",
        requestId: req.requestId,
      });
      return;
    }

    const rows = (await r.json()) as unknown[];
    res.status(201).json({ event: rows[0] ?? null, requestId: req.requestId });
  }
);

organizerRouter.patch(
  "/organizer/events/:id",
  requireAuth,
  requireRole("organizer", "platform_admin"),
  async (req, res) => {
    const parsed = organizerEventPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "validation_error", details: parsed.error.flatten(), requestId: req.requestId });
      return;
    }
    const user = req.user!;
    const id = String(req.params.id).trim();
    const ownerFilter =
      user.role === "organizer" ? `&created_by=eq.${encodeURIComponent(user.id)}` : "";

    const r = await fetch(
      `${env.SUPABASE_URL}/rest/v1/events?id=eq.${encodeURIComponent(id)}${ownerFilter}`,
      {
        method: "PATCH",
        headers: { ...userHeaders(user.accessToken), Prefer: "return=representation" },
        body: JSON.stringify(parsed.data),
      }
    );
    if (!r.ok) {
      res.status(403).json({ error: "organizer_event_update_denied", requestId: req.requestId });
      return;
    }
    const rows = (await r.json()) as unknown[];
    if (!rows[0]) {
      res.status(404).json({ error: "not_found_or_forbidden", requestId: req.requestId });
      return;
    }
    res.json({ event: rows[0], requestId: req.requestId });
  }
);

organizerRouter.get(
  "/organizer/events/:id/reviews",
  requireAuth,
  requireRole("organizer", "platform_admin"),
  async (req, res) => {
    const user = req.user!;
    const eventId = String(req.params.id).trim();

    // Verify ownership first for organizers
    const evRes = await fetch(
      `${env.SUPABASE_URL}/rest/v1/events?id=eq.${encodeURIComponent(eventId)}&select=id,created_by&limit=1`,
      { headers: serviceHeaders() }
    );
    const evRows = evRes.ok ? ((await evRes.json()) as Array<{ id: string; created_by: string | null }>) : [];
    if (!evRows[0]) {
      res.status(404).json({ error: "not_found", requestId: req.requestId });
      return;
    }
    if (user.role === "organizer" && evRows[0].created_by !== user.id) {
      res.status(403).json({ error: "forbidden", requestId: req.requestId });
      return;
    }

    const r = await fetch(
      `${env.SUPABASE_URL}/rest/v1/event_reviews?event_id=eq.${encodeURIComponent(
        eventId
      )}&select=id,previous_status,new_status,notes,created_at&order=created_at.desc`,
      { headers: serviceHeaders() }
    );
    const items = r.ok ? ((await r.json()) as unknown[]) : [];
    res.json({ count: items.length, items, requestId: req.requestId });
  }
);
