import { env, integrationStatus } from "../config/env.js";
import { fetchWithTimeout } from "../utils/safeFetch.js";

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

export interface BudgetReservation {
  id: string | null;
  provider: "tavily" | "gemini";
  credits: number;
  snapshot: BudgetSnapshot;
}

function adminHeaders() {
  return {
    apikey: env.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    "Content-Type": "application/json",
  };
}

/**
 * Per-provider async mutex preventing concurrent requests in the same Node
 * instance from racing past the daily/monthly/10%-dev quota ceilings.
 */
const providerLocks = new Map<"tavily" | "gemini", Promise<void>>();
const inFlightByProvider = new Map<"tavily" | "gemini", number>([
  ["tavily", 0],
  ["gemini", 0],
]);

export async function withProviderBudgetLock<T>(
  provider: "tavily" | "gemini",
  fn: () => Promise<T>
): Promise<T> {
  const prev = providerLocks.get(provider) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  providerLocks.set(provider, prev.then(() => current));

  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}

export function getInFlightCredits(provider: "tavily" | "gemini"): number {
  return inFlightByProvider.get(provider) ?? 0;
}

/**
 * Evaluates current budget from api_usage_logs plus any in-flight reservations.
 * Fails closed if the DB ledger cannot be read.
 */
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

  let r: Response;
  try {
    r = await fetchWithTimeout(
      `${env.SUPABASE_URL}/rest/v1/api_usage_logs?provider=eq.${provider}&cache_hit=eq.false&created_at=gte.${encodeURIComponent(
        startOfMonth
      )}&select=credits_used,created_at`,
      { headers: adminHeaders() },
      8_000
    );
  } catch {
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

  if (!r.ok) {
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

  const inFlight = getInFlightCredits(provider);
  const effectiveDaily = dailyUsed + inFlight;
  const effectiveMonthly = monthlyUsed + inFlight;
  const effectiveMonthCap = Math.min(monthlyLimit, devCeiling ?? monthlyLimit);
  const remainingForDev = Math.max(0, effectiveMonthCap - effectiveMonthly);
  const canSpendOne =
    effectiveDaily + 1 <= dailyLimit &&
    effectiveMonthly + 1 <= effectiveMonthCap &&
    remainingForDev >= 1;

  return {
    provider,
    dailyUsed: effectiveDaily,
    dailyLimit,
    monthlyUsed: effectiveMonthly,
    monthlyLimit,
    devCeiling,
    remainingForDev,
    canSpendOne,
  };
}

/**
 * Atomically checks and reserves `credits` before an external API call.
 * Uses an in-process mutex + in-flight counter + immediate DB reservation row
 * so concurrent requests can never exceed daily/monthly/10%-dev ceilings.
 */
export async function reserveBudgetSlot(entry: {
  provider: "tavily" | "gemini";
  endpoint: string;
  actorId?: string | null;
  credits?: number;
  snapshotFn?: (provider: "tavily" | "gemini") => Promise<BudgetSnapshot>;
  insertFn?: () => Promise<string | null>;
}): Promise<BudgetReservation | null> {
  const credits = entry.credits ?? 1;
  return withProviderBudgetLock(entry.provider, async () => {
    const snapshot = entry.snapshotFn
      ? await entry.snapshotFn(entry.provider)
      : await getBudgetSnapshot(entry.provider);

    if (!snapshot.canSpendOne || snapshot.remainingForDev < credits) {
      return null;
    }

    let reservationId: string | null = null;
    try {
      if (entry.insertFn) {
        reservationId = await entry.insertFn();
      } else if (integrationStatus.supabaseAdminConfigured) {
        const res = await fetchWithTimeout(
          `${env.SUPABASE_URL}/rest/v1/api_usage_logs`,
          {
            method: "POST",
            headers: { ...adminHeaders(), Prefer: "return=representation" },
            body: JSON.stringify({
              provider: entry.provider,
              endpoint: entry.endpoint,
              actor_id: entry.actorId ?? null,
              cache_hit: false,
              credits_used: credits,
              status_code: 102, // Reserved / in-flight (visible to other instances)
              latency_ms: 0,
            }),
          },
          8_000
        );
        if (!res.ok) {
          // Fail closed: cannot persist reservation -> deny external spend
          return null;
        }
        const rows = (await res.json()) as Array<{ id?: string }>;
        reservationId = rows[0]?.id ?? null;
      }
    } catch {
      return null;
    }

    // Track in-flight memory counter ONLY when no DB row backs the reservation
    // (avoids double-counting DB status_code=102 rows while still protecting single-process tests).
    if (!reservationId) {
      inFlightByProvider.set(
        entry.provider,
        (inFlightByProvider.get(entry.provider) ?? 0) + credits
      );
    }

    return {
      id: reservationId,
      provider: entry.provider,
      credits,
      snapshot,
    };
  });
}

/**
 * Finalizes a previously reserved budget slot with the actual HTTP status & latency.
 */
export async function finalizeBudgetSlot(
  reservation: BudgetReservation,
  result: { statusCode: number; latencyMs: number; refundOnFailure?: boolean }
): Promise<void> {
  if (!reservation.id) {
    inFlightByProvider.set(
      reservation.provider,
      Math.max(0, (inFlightByProvider.get(reservation.provider) ?? 0) - reservation.credits)
    );
    return;
  }
  if (!integrationStatus.supabaseAdminConfigured) return;

  try {
    await fetchWithTimeout(
      `${env.SUPABASE_URL}/rest/v1/api_usage_logs?id=eq.${encodeURIComponent(reservation.id)}`,
      {
        method: "PATCH",
        headers: adminHeaders(),
        body: JSON.stringify({
          status_code: result.statusCode,
          latency_ms: Math.max(0, Math.round(result.latencyMs)),
          ...(result.refundOnFailure ? { credits_used: 0 } : {}),
        }),
      },
      8_000
    );
  } catch {
    // Keep conservative reservation intact if settlement update fails
  }
}

export async function getCachedDiscovery(cacheKey: string): Promise<unknown | null> {
  if (!integrationStatus.supabaseAdminConfigured) return null;
  const nowIso = new Date().toISOString();
  try {
    const r = await fetchWithTimeout(
      `${env.SUPABASE_URL}/rest/v1/discovery_cache?cache_key=eq.${encodeURIComponent(
        cacheKey
      )}&expires_at=gt.${encodeURIComponent(nowIso)}&select=payload&limit=1`,
      { headers: adminHeaders() },
      8_000
    );
    if (!r.ok) return null;
    const rows = (await r.json()) as Array<{ payload: unknown }>;
    return rows[0]?.payload ?? null;
  } catch {
    return null;
  }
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
  try {
    await fetchWithTimeout(
      `${env.SUPABASE_URL}/rest/v1/discovery_cache`,
      {
        method: "POST",
        headers: { ...adminHeaders(), Prefer: "resolution=merge-duplicates" },
        body: JSON.stringify({
          cache_key: cacheKey,
          provider,
          query_text: queryText,
          payload,
          expires_at: expiresAt,
        }),
      },
      8_000
    );
  } catch {
    // Cache write failure should not crash a completed response
  }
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
  try {
    await fetchWithTimeout(
      `${env.SUPABASE_URL}/rest/v1/api_usage_logs`,
      {
        method: "POST",
        headers: adminHeaders(),
        body: JSON.stringify({
          provider: entry.provider,
          endpoint: entry.endpoint,
          actor_id: entry.actorId ?? null,
          cache_hit: entry.cacheHit,
          credits_used: entry.creditsUsed,
          status_code: entry.statusCode,
          latency_ms: Math.max(0, Math.round(entry.latencyMs)),
        }),
      },
      8_000
    );
  } catch {
    // Best-effort telemetry for cache hits
  }
}
