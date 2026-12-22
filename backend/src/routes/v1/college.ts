import { Router } from "express";
import { z } from "zod";
import { env } from "../../config/env.js";
import { requireAuth, requireRole } from "../../middleware/auth.js";

export const collegeRouter = Router();

function userHeaders(token: string) {
  return {
    apikey: env.SUPABASE_ANON_KEY,
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}

// ----------------------------------------------------------------------------
// 1. COLLEGE STUDENT ROSTER & AUTHORIZATION (same-college RLS enforced)
// ----------------------------------------------------------------------------
collegeRouter.get(
  "/college/students",
  requireAuth,
  requireRole("college_admin", "platform_admin"),
  async (req, res) => {
    const user = req.user!;
    const collegeFilter =
      user.role === "college_admin" && user.collegeId
        ? `&college_id=eq.${encodeURIComponent(user.collegeId)}`
        : "";
    const r = await fetch(
      `${env.SUPABASE_URL}/rest/v1/profiles?role=eq.student${collegeFilter}&select=id,email,full_name,department,degree,graduation_year,is_authorized,created_at&order=created_at.desc&limit=100`,
      { headers: userHeaders(user.accessToken) }
    );
    if (!r.ok) {
      res.status(502).json({ error: "students_fetch_failed", requestId: req.requestId });
      return;
    }
    const items = (await r.json()) as unknown[];
    res.json({ count: items.length, items, requestId: req.requestId });
  }
);

const authorizeSchema = z.object({ is_authorized: z.boolean() });

collegeRouter.patch(
  "/college/students/:id/authorize",
  requireAuth,
  requireRole("college_admin", "platform_admin"),
  async (req, res) => {
    const parsed = authorizeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "validation_error", requestId: req.requestId });
      return;
    }
    const user = req.user!;
    const studentId = String(req.params.id).trim();
    const r = await fetch(
      `${env.SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(studentId)}`,
      {
        method: "PATCH",
        headers: { ...userHeaders(user.accessToken), Prefer: "return=representation" },
        body: JSON.stringify({ is_authorized: parsed.data.is_authorized }),
      }
    );
    if (!r.ok) {
      res.status(403).json({ error: "authorization_update_denied", requestId: req.requestId });
      return;
    }
    const rows = (await r.json()) as unknown[];
    if (!rows[0]) {
      res.status(404).json({ error: "not_found_or_cross_college", requestId: req.requestId });
      return;
    }
    res.json({ student: rows[0], requestId: req.requestId });
  }
);

// ----------------------------------------------------------------------------
// 2. COLLEGE NOTICES (scoped by college_id)
// ----------------------------------------------------------------------------
const noticeCreateSchema = z.object({
  title: z.string().trim().min(3).max(160),
  body: z.string().trim().min(5).max(1000),
  is_pinned: z.boolean().optional().default(false),
  event_id: z.string().uuid().optional().nullable(),
});

collegeRouter.get("/college/notices", requireAuth, async (req, res) => {
  const user = req.user!;
  const r = await fetch(
    `${env.SUPABASE_URL}/rest/v1/notices?select=id,college_id,author_id,event_id,title,body,is_pinned,created_at&order=is_pinned.desc,created_at.desc&limit=50`,
    { headers: userHeaders(user.accessToken) }
  );
  if (!r.ok) {
    res.status(502).json({ error: "notices_fetch_failed", requestId: req.requestId });
    return;
  }
  const items = (await r.json()) as unknown[];
  res.json({ count: items.length, items, requestId: req.requestId });
});

collegeRouter.post(
  "/college/notices",
  requireAuth,
  requireRole("college_admin", "platform_admin"),
  async (req, res) => {
    const parsed = noticeCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "validation_error", details: parsed.error.flatten(), requestId: req.requestId });
      return;
    }
    const user = req.user!;
    if (!user.collegeId) {
      res.status(400).json({
        error: "college_required",
        message: "Admin account must be assigned to a college before posting notices.",
        requestId: req.requestId,
      });
      return;
    }
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/notices`, {
      method: "POST",
      headers: { ...userHeaders(user.accessToken), Prefer: "return=representation" },
      body: JSON.stringify({
        college_id: user.collegeId,
        author_id: user.id,
        title: parsed.data.title,
        body: parsed.data.body,
        is_pinned: parsed.data.is_pinned,
        event_id: parsed.data.event_id ?? null,
      }),
    });
    if (!r.ok) {
      res.status(400).json({ error: "notice_create_failed", requestId: req.requestId });
      return;
    }
    const rows = (await r.json()) as unknown[];
    res.status(201).json({ notice: rows[0] ?? null, requestId: req.requestId });
  }
);

// ----------------------------------------------------------------------------
// 3. COLLEGE APPROVAL REQUESTS (leave / participation / certificate verification)
// ----------------------------------------------------------------------------
const approvalDecisionSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  review_note: z.string().trim().max(400).optional().default(""),
});

collegeRouter.get(
  "/college/approvals",
  requireAuth,
  requireRole("college_admin", "platform_admin"),
  async (req, res) => {
    const user = req.user!;
    const r = await fetch(
      `${env.SUPABASE_URL}/rest/v1/approval_requests?select=id,college_id,student_id,event_id,kind,reason,start_date,end_date,status,review_note,reviewed_at,created_at&order=created_at.desc&limit=100`,
      { headers: userHeaders(user.accessToken) }
    );
    if (!r.ok) {
      res.status(502).json({ error: "approvals_fetch_failed", requestId: req.requestId });
      return;
    }
    const items = (await r.json()) as unknown[];
    res.json({ count: items.length, items, requestId: req.requestId });
  }
);

collegeRouter.patch(
  "/college/approvals/:id",
  requireAuth,
  requireRole("college_admin", "platform_admin"),
  async (req, res) => {
    const parsed = approvalDecisionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "validation_error", requestId: req.requestId });
      return;
    }
    const user = req.user!;
    const id = String(req.params.id).trim();
    const r = await fetch(
      `${env.SUPABASE_URL}/rest/v1/approval_requests?id=eq.${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: { ...userHeaders(user.accessToken), Prefer: "return=representation" },
        body: JSON.stringify({
          status: parsed.data.status,
          review_note: parsed.data.review_note || null,
          reviewed_by: user.id,
          reviewed_at: new Date().toISOString(),
        }),
      }
    );
    if (!r.ok) {
      res.status(403).json({ error: "approval_decision_denied", requestId: req.requestId });
      return;
    }
    const rows = (await r.json()) as unknown[];
    if (!rows[0]) {
      res.status(404).json({ error: "not_found_or_cross_college", requestId: req.requestId });
      return;
    }
    res.json({ approval: rows[0], requestId: req.requestId });
  }
);
