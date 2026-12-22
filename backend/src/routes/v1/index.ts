import { Router } from "express";
import { z } from "zod";
import { env, integrationStatus } from "../../config/env.js";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { getBudgetSnapshot, TAVILY_PLAN_LIMIT } from "../../services/apiBudget.js";
import { runManualDiscovery } from "../../services/tavilyDiscovery.js";

export const v1Router = Router();

const discoveryRunSchema = z.object({
  query: z.string().trim().min(3).max(160),
  maxResults: z.coerce.number().int().min(1).max(5).optional().default(5),
  cacheOnly: z.boolean().optional().default(false),
});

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
    const params = new URLSearchParams();
    params.set(
      "select",
      "id,slug,title,organizer_name,canonical_url,summary,mode,location,registration_deadline,starts_at,ends_at,lifecycle_status,verification_status,credibility_score,is_demo,tags,required_skills"
    );
    params.set("limit", "100");

    const mode = typeof req.query.mode === "string" ? req.query.mode : "";
    const lifecycle = typeof req.query.lifecycle === "string" ? req.query.lifecycle : "";
    const verification = typeof req.query.verification === "string" ? req.query.verification : "";
    const sort = typeof req.query.sort === "string" ? req.query.sort : "deadline";
    const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 80) : "";

    if (["online", "offline", "hybrid"].includes(mode)) {
      params.set("mode", `eq.${mode}`);
    }
    if (
      ["registration_open", "registration_closed", "ongoing", "completed", "archived"].includes(
        lifecycle
      )
    ) {
      params.set("lifecycle_status", `eq.${lifecycle}`);
    }
    if (["pending", "verified", "needs_review", "rejected"].includes(verification)) {
      params.set("verification_status", `eq.${verification}`);
    }
    if (q) {
      const safe = q.replace(/[%_,()]/g, " ").trim();
      if (safe) params.set("or", `(title.ilike.*${safe}*,organizer_name.ilike.*${safe}*)`);
    }

    if (sort === "credibility") {
      params.set("order", "credibility_score.desc.nullslast");
    } else if (sort === "title") {
      params.set("order", "title.asc");
    } else {
      params.set("order", "registration_deadline.asc.nullslast");
    }

    // Use service role ONLY to also show pending discovered events if caller explicitly requests
    // includePending=1? No — keep anon key strictly so RLS stays authoritative!
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/events?${params.toString()}`, {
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
 * GET /api/v1/discovery/budget
 * Protected platform_admin endpoint returning persisted API usage vs 10% dev ceiling.
 * Never exposes API keys.
 */
v1Router.get("/discovery/budget", requireAuth, requireRole("platform_admin"), async (req, res) => {
  const [tavily, gemini] = await Promise.all([
    getBudgetSnapshot("tavily"),
    getBudgetSnapshot("gemini"),
  ]);
  res.json({
    tavily: {
      ...tavily,
      planLimit: TAVILY_PLAN_LIMIT,
      reservedForDemo: TAVILY_PLAN_LIMIT - (tavily.devCeiling ?? 100),
    },
    gemini,
    autoDiscoveryEnabled: false,
    requestId: req.requestId,
  });
});

/**
 * POST /api/v1/discovery/run
 * Authorized manual Tavily discovery trigger (platform_admin ONLY).
 * Never invoked automatically or on page visits.
 */
v1Router.post("/discovery/run", requireAuth, requireRole("platform_admin"), async (req, res) => {
  const parsed = discoveryRunSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "validation_error",
      message: "Provide a query (3–160 chars).",
      details: parsed.error.flatten().fieldErrors,
      requestId: req.requestId,
    });
    return;
  }

  try {
    const result = await runManualDiscovery({
      query: parsed.data.query,
      maxResults: parsed.data.maxResults,
      cacheOnly: parsed.data.cacheOnly,
      actorId: req.user!.id,
    });
    res.json({ ...result, requestId: req.requestId });
  } catch (err) {
    const code = err instanceof Error ? err.message : "discovery_failed";
    const status =
      code === "tavily_budget_exceeded"
        ? 429
        : code === "cache_miss_only_mode"
          ? 404
          : code === "tavily_not_configured"
            ? 503
            : 502;
    res.status(status).json({
      error: code,
      message:
        code === "tavily_budget_exceeded"
          ? "10% development quota ceiling reached. Reserved demo quota is protected."
          : code === "cache_miss_only_mode"
            ? "No cached result found for this query (cacheOnly mode)."
            : "Manual discovery request failed.",
      requestId: req.requestId,
    });
  }
});

/**
 * GET /api/v1/admin/budgets
 * Protected platform_admin endpoint exposing configured API quota caps (never keys).
 */
v1Router.get("/admin/budgets", requireAuth, requireRole("platform_admin"), async (req, res) => {
  const tavily = await getBudgetSnapshot("tavily");
  const gemini = await getBudgetSnapshot("gemini");
  res.json({
    tavily: {
      configured: integrationStatus.tavilyConfigured,
      dailyUsed: tavily.dailyUsed,
      dailyLimit: env.TAVILY_DAILY_BUDGET,
      monthlyUsed: tavily.monthlyUsed,
      monthlyLimit: env.TAVILY_MONTHLY_BUDGET,
      devCeiling: tavily.devCeiling,
      remainingForDev: tavily.remainingForDev,
    },
    gemini: {
      configured: integrationStatus.geminiConfigured,
      model: env.GEMINI_MODEL,
      dailyUsed: gemini.dailyUsed,
      dailyLimit: env.GEMINI_DAILY_BUDGET,
      monthlyUsed: gemini.monthlyUsed,
      monthlyLimit: env.GEMINI_MONTHLY_BUDGET,
      devCeiling: gemini.devCeiling,
    },
    cacheTtlHours: env.DISCOVERY_CACHE_TTL_HOURS,
    autoDiscoveryEnabled: false,
    requestId: req.requestId,
  });
});
