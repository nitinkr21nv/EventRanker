import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Bookmark, ExternalLink, Search } from "lucide-react";
import { useDemoState } from "../context/DemoStateContext";
import {
  formatLifecycleLabel,
  formatModeLabel,
  formatVerificationLabel,
  type EventLifecycle,
  type EventMode,
  type VerificationStatus,
} from "../data/demoData";
import { EmptyState, ScoreMeter, StatusTag, verificationTone } from "../components/UIPrimitives";

type SortKey = "deadline" | "credibility" | "title";

interface LiveEventRow {
  id: string;
  slug: string;
  title: string;
  organizer_name: string;
  canonical_url?: string;
  summary: string;
  mode: EventMode;
  location: string | null;
  registration_deadline: string | null;
  lifecycle_status: EventLifecycle;
  verification_status: VerificationStatus;
  credibility_score: number | null;
  is_demo: boolean;
  tags: string[];
  required_skills: string[];
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "";

export function DiscoverPage() {
  const { events, bookmarks, toggleBookmark } = useDemoState();
  const [liveRows, setLiveRows] = useState<LiveEventRow[] | null>(null);
  const [liveStatus, setLiveStatus] = useState<"idle" | "loading" | "ready" | "fallback">("idle");
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<EventMode | "all">("all");
  const [lifecycle, setLifecycle] = useState<EventLifecycle | "all">("all");
  const [verification, setVerification] = useState<VerificationStatus | "all">("all");
  const [sortBy, setSortBy] = useState<SortKey>("credibility");

  // Read-only fetch from GET /api/v1/events (NEVER invokes Tavily or Gemini)
  useEffect(() => {
    if (!API_BASE) {
      setLiveStatus("fallback");
      return;
    }
    let active = true;
    setLiveStatus("loading");
    fetch(`${API_BASE}/api/v1/events`, { signal: AbortSignal.timeout(12000) })
      .then(async (r) => {
        if (!r.ok) throw new Error("api_error");
        const json = (await r.json()) as { items?: LiveEventRow[] };
        if (!active) return;
        const rows = json.items ?? [];
        if (rows.length > 0) {
          setLiveRows(rows);
          setLiveStatus("ready");
        } else {
          setLiveRows([]);
          setLiveStatus("fallback");
        }
      })
      .catch(() => {
        if (active) setLiveStatus("fallback");
      });
    return () => {
      active = false;
    };
  }, []);

  const usingLive = liveStatus === "ready" && liveRows !== null && liveRows.length > 0;

  const sourceEvents = useMemo(() => {
    if (usingLive && liveRows) {
      return liveRows.map((row) => ({
        id: row.id,
        slug: row.slug,
        title: row.title,
        organizer: row.organizer_name,
        canonicalUrl: row.canonical_url,
        summary: row.summary || "Discovered from approved hackathon source.",
        mode: row.mode,
        location: row.location ?? "Remote / Check source",
        registrationDeadline: row.registration_deadline
          ? row.registration_deadline.slice(0, 10)
          : "TBD",
        lifecycle: row.lifecycle_status,
        verification: row.verification_status,
        credibilityScore: row.credibility_score,
        tags: row.tags ?? [],
        requiredSkills: row.required_skills ?? [],
        isDemo: row.is_demo,
      }));
    }
    return events.map((e) => ({
      id: e.id,
      slug: e.slug,
      title: e.title,
      organizer: e.organizer,
      canonicalUrl: undefined as string | undefined,
      summary: e.summary,
      mode: e.mode,
      location: e.location,
      registrationDeadline: e.registrationDeadline,
      lifecycle: e.lifecycle,
      verification: e.verification,
      credibilityScore: e.credibilityScore,
      tags: e.tags,
      requiredSkills: e.requiredSkills,
      isDemo: true,
    }));
  }, [usingLive, liveRows, events]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = sourceEvents.filter((e) => {
      if (mode !== "all" && e.mode !== mode) return false;
      if (lifecycle !== "all" && e.lifecycle !== lifecycle) return false;
      if (verification !== "all" && e.verification !== verification) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.organizer.toLowerCase().includes(q) ||
        e.location.toLowerCase().includes(q) ||
        e.tags.some((t) => t.toLowerCase().includes(q)) ||
        e.requiredSkills.some((s) => s.toLowerCase().includes(q))
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === "credibility") {
        return (b.credibilityScore ?? -1) - (a.credibilityScore ?? -1);
      }
      if (sortBy === "deadline") {
        return a.registrationDeadline.localeCompare(b.registrationDeadline);
      }
      return a.title.localeCompare(b.title);
    });
  }, [sourceEvents, query, mode, lifecycle, verification, sortBy]);

  function clearFilters() {
    setQuery("");
    setMode("all");
    setLifecycle("all");
    setVerification("all");
    setSortBy("credibility");
  }

  return (
    <div className="py-10 md:py-14">
      <div className="er-container">
        <div className="max-w-2xl">
          <p className="text-[13px] font-medium" style={{ color: "var(--ink-muted)" }}>
            {usingLive
              ? "Live Supabase catalog (RLS-enforced)"
              : liveStatus === "loading"
                ? "Checking live Supabase catalog..."
                : "Demo fixture fallback (no public verified events in database yet)"}
          </p>
          <h1 className="mt-1 text-[clamp(2.2rem,4vw,3.3rem)] leading-[1.04]">
            Explore verified opportunities.
          </h1>
          <p className="mt-3 text-[15.5px]" style={{ color: "var(--ink-secondary)" }}>
            Filter by format, lifecycle stage, and verification status. Page visits never
            trigger external Tavily or Gemini API calls.
          </p>
        </div>

        {/* Search & Filter Toolbar */}
        <div
          className="mt-8 p-4 md:p-5 er-surface"
          style={{ backgroundColor: "var(--bg-paper)" }}
        >
          <div className="grid gap-3 md:grid-cols-12">
            <div className="md:col-span-5 relative">
              <label htmlFor="discover-search" className="sr-only">
                Search hackathons
              </label>
              <Search
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
                style={{ color: "var(--ink-muted)" }}
              />
              <input
                id="discover-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search title, organizer, skill, or city..."
                className="er-input pl-10"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="filter-mode" className="sr-only">
                Filter by mode
              </label>
              <select
                id="filter-mode"
                value={mode}
                onChange={(e) => setMode(e.target.value as EventMode | "all")}
                className="er-input"
              >
                <option value="all">All modes</option>
                <option value="online">Online</option>
                <option value="hybrid">Hybrid</option>
                <option value="offline">In-person</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="filter-lifecycle" className="sr-only">
                Filter by lifecycle
              </label>
              <select
                id="filter-lifecycle"
                value={lifecycle}
                onChange={(e) => setLifecycle(e.target.value as EventLifecycle | "all")}
                className="er-input"
              >
                <option value="all">All stages</option>
                <option value="registration_open">Registration open</option>
                <option value="registration_closed">Closed</option>
                <option value="ongoing">Ongoing</option>
                <option value="completed">Completed</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            <div className="md:col-span-3 flex gap-2">
              <label htmlFor="filter-verification" className="sr-only">
                Filter by verification
              </label>
              <select
                id="filter-verification"
                value={verification}
                onChange={(e) => setVerification(e.target.value as VerificationStatus | "all")}
                className="er-input"
              >
                <option value="all">All verification</option>
                <option value="verified">Verified</option>
                <option value="needs_review">Needs review</option>
                <option value="pending">Pending review</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          </div>

          <div className="mt-3.5 pt-3 flex flex-wrap items-center justify-between gap-3 text-[13.5px]" style={{ borderTop: "1px solid var(--line-subtle)" }}>
            <span style={{ color: "var(--ink-secondary)" }}>
              Showing <strong style={{ color: "var(--ink-primary)" }}>{filtered.length}</strong> of{" "}
              {sourceEvents.length} {usingLive ? "live Supabase events" : "demo fixtures"}
            </span>

            <div className="flex items-center gap-3 shrink-0">
              <label htmlFor="sort-by" className="whitespace-nowrap shrink-0" style={{ color: "var(--ink-muted)" }}>
                Sort by
              </label>
              <select
                id="sort-by"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className="er-input py-1 px-2.5 text-[13px] w-auto"
              >
                <option value="credibility">Highest credibility</option>
                <option value="deadline">Earliest deadline</option>
                <option value="title">Title (A–Z)</option>
              </select>
              <button
                type="button"
                onClick={clearFilters}
                className="text-[13px] font-medium underline cursor-pointer bg-transparent border-0"
                style={{ color: "var(--bg-forest)", textUnderlineOffset: "3px" }}
              >
                Clear
              </button>
            </div>
          </div>
        </div>

        {/* Results */}
        <div className="mt-8">
          {filtered.length === 0 ? (
            <EmptyState
              title="No matching hackathons"
              description="Try loosening your search text, lifecycle stage, or verification filter."
              action={
                <button type="button" onClick={clearFilters} className="er-btn-forest">
                  Reset filters
                </button>
              }
            />
          ) : (
            <div>
              {filtered.map((event) => {
                const isSaved = bookmarks.includes(event.id);
                return (
                  <article
                    key={event.id}
                    className="er-rule-row py-6 transition-colors hover:bg-[#fbf9f4]"
                  >
                    <div className="grid gap-5 md:grid-cols-12 md:items-start">
                      <div className="md:col-span-7">
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                          <StatusTag tone={verificationTone(event.verification)}>
                            {formatVerificationLabel(event.verification)}
                          </StatusTag>
                          <StatusTag tone="neutral">{formatModeLabel(event.mode)}</StatusTag>
                          <StatusTag tone="neutral">
                            {formatLifecycleLabel(event.lifecycle)}
                          </StatusTag>
                          <span
                            className="er-mono text-[11.5px]"
                            style={{ color: "var(--ink-muted)" }}
                          >
                            {event.isDemo ? "demo fixture" : "live source"}
                          </span>
                        </div>

                        <h2 className="text-[1.85rem] leading-[1.14]">
                          <Link
                            to={`/events/${event.slug}`}
                            style={{ color: "var(--ink-primary)", textDecoration: "none" }}
                            className="hover:underline"
                          >
                            {event.title}
                          </Link>
                        </h2>
                        <p className="mt-1 text-[13.5px]" style={{ color: "var(--ink-muted)" }}>
                          {event.organizer}
                        </p>
                        <p
                          className="mt-2.5 text-[14.5px] leading-[1.55] max-w-2xl"
                          style={{ color: "var(--ink-secondary)" }}
                        >
                          {event.summary}
                        </p>

                        <div className="mt-3 flex flex-wrap gap-2">
                          {event.requiredSkills.map((skill) => (
                            <span
                              key={skill}
                              className="text-[12px] px-2 py-0.5 rounded-xs"
                              style={{
                                backgroundColor: "var(--bg-sand)",
                                color: "var(--ink-secondary)",
                              }}
                            >
                              {skill}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="md:col-span-3 space-y-3 text-[13.5px]">
                        <div>
                          <p style={{ color: "var(--ink-muted)" }}>Deadline</p>
                          <p className="er-mono font-medium">{event.registrationDeadline}</p>
                        </div>
                        <div>
                          <p style={{ color: "var(--ink-muted)" }}>Location</p>
                          <p className="font-medium">{event.location}</p>
                        </div>
                        <div>
                          <div className="flex items-center justify-between text-[12.5px] mb-1">
                            <span style={{ color: "var(--ink-muted)" }}>Credibility</span>
                            <span className="er-mono font-medium">
                              {event.credibilityScore ?? "—"}/100
                            </span>
                          </div>
                          <ScoreMeter
                            value={event.credibilityScore ?? 0}
                            tone={
                              event.verification === "verified"
                                ? "forest"
                                : event.verification === "rejected"
                                  ? "rejected"
                                  : "review"
                            }
                            label={`Credibility score for ${event.title}`}
                          />
                        </div>
                      </div>

                      <div className="md:col-span-2 flex md:flex-col gap-2 md:items-end">
                        {event.canonicalUrl ? (
                          <a
                            href={event.canonicalUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="er-btn-forest w-full md:w-auto text-[13.5px] py-2 px-4"
                          >
                            Source
                            <ExternalLink size={14} aria-hidden="true" />
                          </a>
                        ) : (
                          <Link
                            to={`/events/${event.slug}`}
                            className="er-btn-forest w-full md:w-auto text-[13.5px] py-2 px-4"
                          >
                            Inspect
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleBookmark(event.id)}
                          aria-pressed={isSaved}
                          className="er-btn-outline w-full md:w-auto text-[13.5px] py-2 px-3.5"
                          style={
                            isSaved
                              ? { borderColor: "var(--bg-forest)", color: "var(--bg-forest)" }
                              : undefined
                          }
                        >
                          <Bookmark
                            size={15}
                            fill={isSaved ? "currentColor" : "none"}
                            aria-hidden="true"
                          />
                          {isSaved ? "Saved" : "Save"}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
