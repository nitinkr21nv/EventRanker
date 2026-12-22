import { env, integrationStatus } from "../config/env.js";

/**
 * Verified Researcher free-plan quota: 1000 credits/month.
 * Strict policy: max 10% (100 credits) cumulative for dev phases,
 * preserving >= 90% (900 credits) for live demo & future use.
 */
export const TAVILY_PLAN_LIMIT = 1000;
export const TAVILY_DEV_MAX_CREDITS = 100; // 10% hard ceiling
export const GEMINI_DEV_MAX_REQUESTS = 10; // Conservative <=10% dev cap (0 Tavily calls in Phase 5)

export interface BudgetSnapshot {
  provider: "tavily" | "gemini";
  dailyUsed: number;
  dailyLimit: number;
  monthlyUsed: number;
  monthlyLimit: number;
  devCeiling: number | null;
  remainingForDev: number;
  canSpendOne: boolean;
}

function adminHeaders() {
  return {
    apikey: env.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    "Content-Type": "application/json",
  };
}

export async function getBudgetSnapshot(provider: "tavily" | "gemini"): Promise<BudgetSnapshot> {
  const dailyLimit = provider === "tavily" ? env.TAVILY_DAILY_BUDGET : env.GEMINI_DAILY_BUDGET;
  const monthlyLimit =
    provider === "tavily" ? env.TAVILY_MONTHLY_BUDGET : env.GEMINI_MONTHLY_BUDGET;
  const devCeiling =
    provider === "tavily" ? TAVILY_DEV_MAX_CREDITS : GEMINI_DEV_MAX_REQUESTS;

  if (!integrationStatus.supabaseAdminConfigured) {
    return {
      provider,
      dailyUsed: 0,
      dailyLimit,
      monthlyUsed: 0,
      monthlyLimit,
      devCeiling,
      remainingForDev: 0,
      canSpendOne: false,
    };
  }

  const now = new Date();
  const startOfDay = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  ).toISOString();
  const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();

  const r = await fetch(
    `${env.SUPABASE_URL}/rest/v1/api_usage_logs?provider=eq.${provider}&cache_hit=eq.false&created_at=gte.${encodeURIComponent(
      startOfMonth
    )}&select=credits_used,created_at`,
    { headers: adminHeaders() }
  );

  if (!r.ok) {
    // Fail closed if budget tracking cannot be read.
    return {
      provider,
      dailyUsed: 0,
      dailyLimit,
      monthlyUsed: 0,
      monthlyLimit,
      devCeiling,
      remainingForDev: 0,
      canSpendOne: false,
    };
  }

  const rows = (await r.json()) as Array<{ credits_used: number; created_at: string }>;
  let dailyUsed = 0;
  let monthlyUsed = 0;
  for (const row of rows) {
    const credits = Number(row.credits_used) || 0;
    monthlyUsed += credits;
    if (row.created_at >= startOfDay) {
      dailyUsed += credits;
    }
  }

  const effectiveMonthCap = Math.min(monthlyLimit, devCeiling ?? monthlyLimit);
  const remainingForDev = Math.max(0, effectiveMonthCap - monthlyUsed);
  const canSpendOne =
    dailyUsed + 1 <= dailyLimit && monthlyUsed + 1 <= effectiveMonthCap && remainingForDev >= 1;

  return {
    provider,
    dailyUsed,
    dailyLimit,
    monthlyUsed,
    monthlyLimit,
    devCeiling,
    remainingForDev,
    canSpendOne,
  };
}

export async function getCachedDiscovery(cacheKey: string): Promise<unknown | null> {
  if (!integrationStatus.supabaseAdminConfigured) return null;
  const nowIso = new Date().toISOString();
  const r = await fetch(
    `${env.SUPABASE_URL}/rest/v1/discovery_cache?cache_key=eq.${encodeURIComponent(
      cacheKey
    )}&expires_at=gt.${encodeURIComponent(nowIso)}&select=payload&limit=1`,
    { headers: adminHeaders() }
  );
  if (!r.ok) return null;
  const rows = (await r.json()) as Array<{ payload: unknown }>;
  return rows[0]?.payload ?? null;
}

export async function setCachedDiscovery(
  cacheKey: string,
  provider: "tavily" | "gemini",
  queryText: string,
  payload: unknown,
  ttlHours = env.DISCOVERY_CACHE_TTL_HOURS
): Promise<void> {
  if (!integrationStatus.supabaseAdminConfigured) return;
  const expiresAt = new Date(Date.now() + ttlHours * 3600 * 1000).toISOString();
  await fetch(`${env.SUPABASE_URL}/rest/v1/discovery_cache`, {
    method: "POST",
    headers: { ...adminHeaders(), Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify({
      cache_key: cacheKey,
      provider,
      query_text: queryText,
      payload,
      expires_at: expiresAt,
    }),
  });
}

export async function logApiUsage(entry: {
  provider: "tavily" | "gemini";
  endpoint: string;
  actorId?: string | null;
  cacheHit: boolean;
  creditsUsed: number;
  statusCode: number;
  latencyMs: number;
}): Promise<void> {
  if (!integrationStatus.supabaseAdminConfigured) return;
  await fetch(`${env.SUPABASE_URL}/rest/v1/api_usage_logs`, {
    method: "POST",
    headers: adminHeaders(),
    body: JSON.stringify({
      provider: entry.provider,
      endpoint: entry.endpoint,
      actor_id: entry.actorId ?? null,
      cache_hit: entry.cacheHit,
      credits_used: entry.creditsUsed,
      status_code: entry.statusCode,
      latency_ms: entry.latencyMs,
    }),
  });
}
