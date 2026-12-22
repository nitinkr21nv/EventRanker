import { Router } from "express";
import { z } from "zod";
import { env, integrationStatus } from "../../config/env.js";
import { requireAuth, requireRole } from "../../middleware/auth.js";

export const v1Router = Router();

const profileUpdateSchema = z.object({
  full_name: z.string().trim().min(2).max(120).optional(),
  student_identifier: z.string().trim().max(64).nullable().optional(),
  department: z.string().trim().max(120).nullable().optional(),
  degree: z.string().trim().max(120).nullable().optional(),
  graduation_year: z.coerce.number().int().min(2020).max(2035).nullable().optional(),
  location: z.string().trim().max(120).nullable().optional(),
  skills: z.array(z.string().trim().min(1).max(40)).max(25).optional(),
  interests: z.array(z.string().trim().min(1).max(40)).max(25).optional(),
  preferred_modes: z.array(z.enum(["online", "offline", "hybrid"])).min(1).max(3).optional(),
  onboarding_completed: z.boolean().optional(),
});

/**
 * GET /api/v1/events
 * Reads publicly visible events from Supabase using the publishable/anon key
 * so PostgreSQL Row-Level Security remains strictly enforced.
 */
v1Router.get("/events", async (req, res) => {
  if (!integrationStatus.supabaseConfigured) {
    res.json({
      mode: "demo-offline",
      source: "unconfigured",
      items: [],
      message: "Supabase is not configured. Frontend falls back to labeled demo fixtures.",
      requestId: req.requestId,
    });
    return;
  }

  try {
    const query =
      "select=id,slug,title,organizer_name,summary,mode,location,registration_deadline,starts_at,ends_at,lifecycle_status,verification_status,credibility_score,is_demo,tags,required_skills&order=registration_deadline.asc.nullslast&limit=50";
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/events?${query}`, {
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${env.SUPABASE_ANON_KEY}`,
      },
    });

    if (!r.ok) {
      res.status(502).json({
        error: "supabase_query_failed",
        message: "Could not read events from Supabase.",
        requestId: req.requestId,
      });
      return;
    }

    const items = (await r.json()) as unknown[];
    res.json({
      mode: env.DEMO_MODE ? "demo-offline" : "live",
      source: "supabase_rls",
      count: items.length,
      items,
      requestId: req.requestId,
    });
  } catch {
    res.status(502).json({
      error: "supabase_unreachable",
      message: "Upstream database connection failed.",
      requestId: req.requestId,
    });
  }
});

/**
 * GET /api/v1/auth/me
 * Protected endpoint verifying Bearer JWT and returning the caller's full profile.
 */
v1Router.get("/auth/me", requireAuth, async (req, res) => {
  const user = req.user!;
  try {
    const r = await fetch(
      `${env.SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(
        user.id
      )}&select=id,email,full_name,role,college_id,student_identifier,department,degree,graduation_year,location,skills,interests,preferred_modes,is_authorized,created_at,updated_at&limit=1`,
      {
        headers: {
          apikey: env.SUPABASE_ANON_KEY,
          Authorization: `Bearer ${user.accessToken}`,
        },
      }
    );

    if (!r.ok) {
      res.status(502).json({
        error: "profile_fetch_failed",
        message: "Could not fetch profile from Supabase.",
        requestId: req.requestId,
      });
      return;
    }

    const rows = (await r.json()) as Record<string, unknown>[];
    res.json({
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        collegeId: user.collegeId,
      },
      profile: rows[0] ?? null,
      requestId: req.requestId,
    });
  } catch {
    res.status(502).json({
      error: "profile_upstream_error",
      message: "Failed to contact Supabase profile service.",
      requestId: req.requestId,
    });
  }
});

/**
 * PATCH /api/v1/profile
 * Updates ONLY safe profile/preference columns using the caller's Bearer JWT.
 * Sensitive fields (role, college_id, is_authorized, email) are stripped by Zod
 * AND locked by Postgres trigger trg_profiles_guard_sensitive.
 */
v1Router.patch("/profile", requireAuth, async (req, res) => {
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "validation_error",
      message: "Invalid profile fields.",
      details: parsed.error.flatten().fieldErrors,
      requestId: req.requestId,
    });
    return;
  }

  const user = req.user!;
  const payload = { ...parsed.data };
  // Never pass onboarding_completed if migration 0002 hasn't been executed yet — retry cleanly on 400.
  try {
    const patch = async (body: Record<string, unknown>) =>
      fetch(`${env.SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}`, {
        method: "PATCH",
        headers: {
          apikey: env.SUPABASE_ANON_KEY,
          Authorization: `Bearer ${user.accessToken}`,
          "Content-Type": "application/json",
          Prefer: "return=representation",
        },
        body: JSON.stringify(body),
      });

    let r = await patch(payload);
    if (!r.ok && "onboarding_completed" in payload) {
      const errText = await r.text();
      if (errText.includes("onboarding_completed")) {
        const { onboarding_completed: _ignored, ...fallbackBody } = payload;
        r = await patch(fallbackBody);
      } else {
        res.status(400).json({
          error: "profile_update_failed",
          message: "Profile update rejected by database policy.",
          requestId: req.requestId,
        });
        return;
      }
    }

    if (!r.ok) {
      res.status(400).json({
        error: "profile_update_failed",
        message: "Profile update rejected by database policy.",
        requestId: req.requestId,
      });
      return;
    }

    const updated = (await r.json()) as Record<string, unknown>[];
    res.json({
      profile: updated[0] ?? null,
      requestId: req.requestId,
    });
  } catch {
    res.status(502).json({
      error: "profile_upstream_error",
      message: "Failed to save profile changes.",
      requestId: req.requestId,
    });
  }
});

/**
 * Role verification endpoints (used by frontend & automated RBAC tests).
 */
v1Router.get("/student/access", requireAuth, requireRole("student", "platform_admin"), (req, res) => {
  res.json({ allowed: true, role: req.user!.role, scope: "student", requestId: req.requestId });
});

v1Router.get(
  "/college/access",
  requireAuth,
  requireRole("college_admin", "platform_admin"),
  (req, res) => {
    res.json({
      allowed: true,
      role: req.user!.role,
      collegeId: req.user!.collegeId,
      scope: "college_admin",
      requestId: req.requestId,
    });
  }
);

v1Router.get(
  "/organizer/access",
  requireAuth,
  requireRole("organizer", "platform_admin"),
  (req, res) => {
    res.json({ allowed: true, role: req.user!.role, scope: "organizer", requestId: req.requestId });
  }
);

/**
 * GET /api/v1/admin/budgets
 * Protected platform_admin endpoint exposing configured API quota caps (never keys).
 */
v1Router.get("/admin/budgets", requireAuth, requireRole("platform_admin"), (req, res) => {
  res.json({
    tavily: {
      configured: integrationStatus.tavilyConfigured,
      dailyLimit: env.TAVILY_DAILY_BUDGET,
      monthlyLimit: env.TAVILY_MONTHLY_BUDGET,
    },
    gemini: {
      configured: integrationStatus.geminiConfigured,
      model: env.GEMINI_MODEL,
      dailyLimit: env.GEMINI_DAILY_BUDGET,
      monthlyLimit: env.GEMINI_MONTHLY_BUDGET,
    },
    cacheTtlHours: env.DISCOVERY_CACHE_TTL_HOURS,
    requestId: req.requestId,
  });
});
