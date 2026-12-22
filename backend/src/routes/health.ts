import { Router } from "express";
import { env, integrationStatus } from "../config/env.js";

export const healthRouter = Router();

healthRouter.get("/", (req, res) => {
  res.status(200).json({
    status: "ok",
    service: "eventranker-api",
    version: "0.1.0",
    environment: env.NODE_ENV,
    mode: env.DEMO_MODE || !integrationStatus.supabaseConfigured ? "demo-offline" : "live",
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    requestId: req.requestId,
    integrations: {
      supabase: integrationStatus.supabaseConfigured ? "configured" : "pending_config",
      tavily: integrationStatus.tavilyConfigured ? "configured" : "pending_config",
      gemini: integrationStatus.geminiConfigured ? "configured" : "pending_config",
    },
    budgets: {
      tavily: {
        dailyLimit: env.TAVILY_DAILY_BUDGET,
        monthlyLimit: env.TAVILY_MONTHLY_BUDGET,
      },
      gemini: {
        dailyLimit: env.GEMINI_DAILY_BUDGET,
        monthlyLimit: env.GEMINI_MONTHLY_BUDGET,
        model: env.GEMINI_MODEL,
      },
      cacheTtlHours: env.DISCOVERY_CACHE_TTL_HOURS,
    },
  });
});
