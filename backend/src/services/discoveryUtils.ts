import { createHash } from "node:crypto";

export const APPROVED_SOURCE_DOMAINS = [
  "devfolio.co",
  "devpost.com",
  "unstop.com",
  "hack2skill.com",
] as const;

const TRACKING_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "ref",
  "fbclid",
  "gclid",
  "mc_cid",
  "mc_eid",
  "source",
]);

export function sha256Hex(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

export function slugify(input: string, maxLen = 72): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, maxLen);
}

/**
 * Normalizes a URL deterministically for canonical deduplication:
 * lowercases host, strips leading www., strips tracking query params & hash,
 * and trims trailing slash.
 */
export function normalizeUrl(rawUrl: string): string {
  const parsed = new URL(rawUrl.trim());
  parsed.protocol = parsed.protocol.toLowerCase();
  parsed.hostname = parsed.hostname.toLowerCase().replace(/^www\./, "");
  parsed.hash = "";

  const keptParams: Array<[string, string]> = [];
  parsed.searchParams.forEach((value, key) => {
    const lk = key.toLowerCase();
    if (!lk.startsWith("utm_") && !TRACKING_PARAMS.has(lk)) {
      keptParams.push([lk, value]);
    }
  });
  keptParams.sort(([a], [b]) => a.localeCompare(b));
  parsed.search = "";
  for (const [k, v] of keptParams) {
    parsed.searchParams.append(k, v);
  }

  let out = parsed.toString();
  if (out.endsWith("/") && parsed.pathname !== "/") {
    out = out.slice(0, -1);
  }
  return out;
}

export function buildDedupFingerprint(
  title: string,
  organizer: string,
  startsAtIso: string | null
): string {
  const monthBucket = startsAtIso ? startsAtIso.slice(0, 7) : "undated";
  return `${slugify(title, 48)}|${slugify(organizer, 32)}|${monthBucket}`;
}

export interface SourceClassification {
  sourceName: string;
  baseDomain: string;
  trustTier: number;
  approved: boolean;
}

export function classifySource(rawUrl: string): SourceClassification {
  let host = "";
  try {
    host = new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return { sourceName: "Unknown", baseDomain: "", trustTier: 1, approved: false };
  }

  if (host === "devfolio.co" || host.endsWith(".devfolio.co")) {
    return { sourceName: "Devfolio", baseDomain: "devfolio.co", trustTier: 4, approved: true };
  }
  if (host === "devpost.com" || host.endsWith(".devpost.com")) {
    return { sourceName: "Devpost", baseDomain: "devpost.com", trustTier: 4, approved: true };
  }
  if (host === "unstop.com" || host.endsWith(".unstop.com")) {
    return { sourceName: "Unstop", baseDomain: "unstop.com", trustTier: 4, approved: true };
  }
  if (host === "hack2skill.com" || host.endsWith(".hack2skill.com")) {
    return { sourceName: "Hack2skill", baseDomain: "hack2skill.com", trustTier: 3, approved: true };
  }
  if (host.endsWith(".edu") || host.endsWith(".ac.in") || host.endsWith(".edu.in")) {
    return { sourceName: "College Website", baseDomain: host, trustTier: 5, approved: true };
  }

  return { sourceName: host, baseDomain: host, trustTier: 2, approved: false };
}

export type LifecycleState =
  | "registration_open"
  | "registration_closed"
  | "ongoing"
  | "completed"
  | "archived";

/**
 * Resolves lifecycle strictly from real deadline/date evidence.
 * If registration_deadline has passed, marks event registration_closed.
 */
export function resolveLifecycle(
  deadlineIso: string | null,
  endsAtIso: string | null = null,
  nowMs = Date.now()
): LifecycleState {
  if (endsAtIso) {
    const endMs = Date.parse(endsAtIso);
    if (!Number.isNaN(endMs) && endMs < nowMs) return "completed";
  }
  if (deadlineIso) {
    const dlMs = Date.parse(deadlineIso);
    if (!Number.isNaN(dlMs) && dlMs < nowMs) return "registration_closed";
  }
  return "registration_open";
}

export function extractIsoDate(text: string): string | null {
  const isoMatch = text.match(/\b(202[6-9]|203\d)-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/);
  if (isoMatch) return `${isoMatch[0]}T23:59:59Z`;
  return null;
}

export function inferMode(text: string): "online" | "offline" | "hybrid" {
  const lower = text.toLowerCase();
  if (lower.includes("hybrid")) return "hybrid";
  if (lower.includes("in-person") || lower.includes("offline") || lower.includes("on-campus")) {
    return "offline";
  }
  return "online";
}

export interface RawTavilyResult {
  title?: string;
  url?: string;
  content?: string;
}

export interface ExtractedCandidate {
  title: string;
  slug: string;
  organizer_name: string;
  canonical_url: string;
  canonical_url_hash: string;
  dedup_fingerprint: string;
  summary: string;
  mode: "online" | "offline" | "hybrid";
  registration_deadline: string | null;
  lifecycle_status: LifecycleState;
  verification_status: "pending";
  is_demo: false;
  tags: string[];
  required_skills: string[];
  source: SourceClassification;
  raw_snippet: string;
}

const KNOWN_SKILLS = [
  "React",
  "TypeScript",
  "JavaScript",
  "Python",
  "Node.js",
  "PostgreSQL",
  "SQL",
  "AI",
  "Web3",
  "Cloud",
  "Android",
  "Flutter",
];

/**
 * Extracts structured event candidate strictly from observed Tavily metadata.
 * Never fabricates dates, prizes, or organizer claims.
 */
export function extractStructuredEvent(result: RawTavilyResult): ExtractedCandidate | null {
  const rawUrl = result.url?.trim();
  const rawTitle = result.title?.trim();
  if (!rawUrl || !rawTitle) return null;

  let canonicalUrl: string;
  try {
    canonicalUrl = normalizeUrl(rawUrl);
  } catch {
    return null;
  }

  const source = classifySource(canonicalUrl);
  const content = (result.content ?? "").replace(/\s+/g, " ").trim();
  const combined = `${rawTitle} ${content}`;
  const cleanTitle = rawTitle.replace(/\s*[|\-–]\s*(Devpost|Devfolio|Unstop|Hack2skill).*$/i, "").trim().slice(0, 140);
  if (cleanTitle.length < 3) return null;

  const deadline = extractIsoDate(content);
  const lifecycle = resolveLifecycle(deadline);
  const hash = sha256Hex(canonicalUrl);
  const slugBase = slugify(cleanTitle, 58) || "discovered-event";
  const slug = `${slugBase}-${hash.slice(0, 8)}`;

  const skills = KNOWN_SKILLS.filter((s) =>
    new RegExp(`\\b${s.replace(".", "\\.")}\\b`, "i").test(combined)
  );

  return {
    title: cleanTitle,
    slug,
    organizer_name: source.sourceName,
    canonical_url: canonicalUrl,
    canonical_url_hash: hash,
    dedup_fingerprint: buildDedupFingerprint(cleanTitle, source.sourceName, deadline),
    summary: content.slice(0, 280),
    mode: inferMode(combined),
    registration_deadline: deadline,
    lifecycle_status: lifecycle,
    verification_status: "pending",
    is_demo: false,
    tags: [source.sourceName, "Discovered"],
    required_skills: skills,
    source,
    raw_snippet: content.slice(0, 400),
  };
}
