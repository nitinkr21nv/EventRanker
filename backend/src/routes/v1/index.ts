import { Router } from "express";
import { env, integrationStatus } from "../../config/env.js";
import { requireAuth, requireRole } from "../../middleware/auth.js";

export const v1Router = Router();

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
 * Protected endpoint verifying Bearer JWT and returning resolved role/college scope.
 */
v1Router.get("/auth/me", requireAuth, (req, res) => {
  res.json({
    user: req.user,
    requestId: req.requestId,
  });
});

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
