import { env, integrationStatus } from "../config/env.js";
import {
  APPROVED_SOURCE_DOMAINS,
  extractStructuredEvent,
  sha256Hex,
  type ExtractedCandidate,
  type RawTavilyResult,
} from "./discoveryUtils.js";
import {
  finalizeBudgetSlot,
  getBudgetSnapshot,
  getCachedDiscovery,
  logApiUsage,
  reserveBudgetSlot,
  setCachedDiscovery,
} from "./apiBudget.js";
import { fetchWithTimeout } from "../utils/safeFetch.js";

function adminHeaders() {
  return {
    apikey: env.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    "Content-Type": "application/json",
  };
}

export interface DiscoveryRunResult {
  query: string;
  cacheHit: boolean;
  creditsUsed: number;
  discovered: number;
  inserted: number;
  mergedDuplicates: number;
  skippedUnapproved: number;
  remainingDevCredits: number;
  items: Array<{ title: string; canonical_url: string; source: string; status: "inserted" | "merged" | "skipped" }>;
}

async function persistCandidates(candidates: ExtractedCandidate[]) {
  let inserted = 0;
  let mergedDuplicates = 0;
  const summary: DiscoveryRunResult["items"] = [];

  for (const c of candidates) {
    // 1. Check exact canonical_url_hash duplicate
    const byHashRes = await fetch(
      `${env.SUPABASE_URL}/rest/v1/events?canonical_url_hash=eq.${encodeURIComponent(
        c.canonical_url_hash
      )}&select=id&limit=1`,
      { headers: adminHeaders() }
    );
    const byHash = byHashRes.ok ? ((await byHashRes.json()) as Array<{ id: string }>) : [];
    if (byHash.length > 0) {
      mergedDuplicates++;
      summary.push({
        title: c.title,
        canonical_url: c.canonical_url,
        source: c.source.sourceName,
        status: "merged",
      });
      continue;
    }

    // 2. Check secondary dedup_fingerprint match
    const byFpRes = await fetch(
      `${env.SUPABASE_URL}/rest/v1/events?dedup_fingerprint=eq.${encodeURIComponent(
        c.dedup_fingerprint
      )}&select=id&limit=1`,
      { headers: adminHeaders() }
    );
    const byFp = byFpRes.ok ? ((await byFpRes.json()) as Array<{ id: string }>) : [];
    if (byFp.length > 0) {
      // Link alternate source URL to canonical event
      await fetch(`${env.SUPABASE_URL}/rest/v1/event_source_links`, {
        method: "POST",
        headers: { ...adminHeaders(), Prefer: "resolution=ignore-duplicates" },
        body: JSON.stringify({
          event_id: byFp[0].id,
          source_url: c.canonical_url,
          source_url_hash: c.canonical_url_hash,
          discovered_via: "tavily",
          raw_snippet: c.raw_snippet,
        }),
      });
      mergedDuplicates++;
      summary.push({
        title: c.title,
        canonical_url: c.canonical_url,
        source: c.source.sourceName,
        status: "merged",
      });
      continue;
    }

    // 3. Insert new canonical event strictly as pending (never auto-verified in Phase 4)
    const insertRes = await fetch(`${env.SUPABASE_URL}/rest/v1/events`, {
      method: "POST",
      headers: { ...adminHeaders(), Prefer: "return=representation" },
      body: JSON.stringify({
        title: c.title,
        slug: c.slug,
        organizer_name: c.organizer_name,
        canonical_url: c.canonical_url,
        canonical_url_hash: c.canonical_url_hash,
        dedup_fingerprint: c.dedup_fingerprint,
        summary: c.summary,
        mode: c.mode,
        registration_deadline: c.registration_deadline,
        lifecycle_status: c.lifecycle_status,
        verification_status: "pending",
        is_demo: false,
        tags: c.tags,
        required_skills: c.required_skills,
      }),
    });

    if (insertRes.ok) {
      const created = (await insertRes.json()) as Array<{ id: string }>;
      if (created[0]?.id) {
        await fetch(`${env.SUPABASE_URL}/rest/v1/event_source_links`, {
          method: "POST",
          headers: { ...adminHeaders(), Prefer: "resolution=ignore-duplicates" },
          body: JSON.stringify({
            event_id: created[0].id,
            source_url: c.canonical_url,
            source_url_hash: c.canonical_url_hash,
            discovered_via: "tavily",
            raw_snippet: c.raw_snippet,
          }),
        });
      }
      inserted++;
      summary.push({
        title: c.title,
        canonical_url: c.canonical_url,
        source: c.source.sourceName,
        status: "inserted",
      });
    } else {
      mergedDuplicates++;
      summary.push({
        title: c.title,
        canonical_url: c.canonical_url,
        source: c.source.sourceName,
        status: "skipped",
      });
    }
  }

  return { inserted, mergedDuplicates, summary };
}

/**
 * Authorized manual Tavily discovery trigger (never runs automatically or on page load).
 * Checks discovery_cache first, enforces hard 10% cumulative dev quota ceiling,
 * and persists results strictly as pending_review with source attribution.
 */
export async function runManualDiscovery(options: {
  query: string;
  actorId?: string | null;
  maxResults?: number;
  cacheOnly?: boolean;
}): Promise<DiscoveryRunResult> {
  const cleanQuery = options.query.trim();
  const maxResults = Math.min(5, Math.max(1, options.maxResults ?? 5));
  const cacheKey = `tavily:basic:${sha256Hex(`${cleanQuery.toLowerCase()}|${maxResults}`)}`;

  const cached = (await getCachedDiscovery(cacheKey)) as { results?: RawTavilyResult[] } | null;

  let rawResults: RawTavilyResult[] = [];
  let cacheHit = false;
  let creditsUsed = 0;

  if (cached?.results) {
    rawResults = cached.results;
    cacheHit = true;
    await logApiUsage({
      provider: "tavily",
      endpoint: "/search",
      actorId: options.actorId,
      cacheHit: true,
      creditsUsed: 0,
      statusCode: 200,
      latencyMs: 0,
    });
  } else {
    if (options.cacheOnly) {
      throw new Error("cache_miss_only_mode");
    }
    if (!integrationStatus.tavilyConfigured) {
      throw new Error("tavily_not_configured");
    }
    const reservation = await reserveBudgetSlot({
      provider: "tavily",
      endpoint: "/search",
      actorId: options.actorId,
      credits: 1,
    });
    if (!reservation) {
      throw new Error("tavily_budget_exceeded");
    }

    const started = Date.now();
    let res: Response;
    try {
      res = await fetchWithTimeout(
        "https://api.tavily.com/search",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${env.TAVILY_API_KEY}`,
          },
          body: JSON.stringify({
            query: cleanQuery,
            search_depth: "basic",
            max_results: maxResults,
            include_domains: [...APPROVED_SOURCE_DOMAINS],
          }),
        },
        15_000
      );
    } catch (err) {
      const latencyMs = Date.now() - started;
      await finalizeBudgetSlot(reservation, { statusCode: 504, latencyMs });
      throw err;
    }
    const latencyMs = Date.now() - started;

    // Charge 1 credit conservatively for every executed search call
    creditsUsed = 1;
    await finalizeBudgetSlot(reservation, { statusCode: res.status, latencyMs });

    if (!res.ok) {
      throw new Error(`tavily_http_${res.status}`);
    }

    const json = (await res.json()) as { results?: RawTavilyResult[] };
    rawResults = json.results ?? [];
    await setCachedDiscovery(cacheKey, "tavily", cleanQuery, { results: rawResults });
  }

  const extracted = rawResults
    .map(extractStructuredEvent)
    .filter((c): c is ExtractedCandidate => c !== null);
  const approved = extracted.filter((c) => c.source.approved);
  const skippedUnapproved = extracted.length - approved.length;

  const { inserted, mergedDuplicates, summary } = await persistCandidates(approved);
  const budgetAfter = await getBudgetSnapshot("tavily");

  return {
    query: cleanQuery,
    cacheHit,
    creditsUsed,
    discovered: rawResults.length,
    inserted,
    mergedDuplicates,
    skippedUnapproved,
    remainingDevCredits: budgetAfter.remainingForDev,
    items: summary,
  };
}
