import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  Users,
} from "lucide-react";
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

interface LiveDetailPayload {
  event: {
    id: string;
    slug: string;
    title: string;
    organizer_name: string;
    canonical_url?: string;
    summary: string;
    description?: string;
    mode: EventMode;
    location: string | null;
    registration_deadline: string | null;
    starts_at?: string | null;
    ends_at?: string | null;
    lifecycle_status: EventLifecycle;
    verification_status: VerificationStatus;
    credibility_score: number | null;
    credibility_evidence?: {
      confidence?: string;
      explanation?: string;
      evidence_references?: string[];
      warning_indicators?: string[];
      manually_verified?: boolean;
      verification_type?: string;
      official_url?: string;
      organizer_verified?: string;
      registration_status?: string;
      fee_note?: string;
      verified_at?: string;
    };
    is_demo?: boolean;
  };
  sources: Array<{
    id: string;
    source_url: string;
    discovered_via: string;
    raw_snippet?: string;
  }>;
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "";

export function EventDetailPage() {
  const { slug } = useParams();
  const { events, bookmarks, toggleBookmark, participations, applyToEvent, teamPosts } =
    useDemoState();
  const [teamName, setTeamName] = useState("");
  const [appliedToast, setAppliedToast] = useState(false);
  const [liveDetail, setLiveDetail] = useState<LiveDetailPayload | null>(null);

  const demoEvent = events.find((e) => e.slug === slug);

  useEffect(() => {
    if (!API_BASE || !slug || demoEvent) {
      setLiveDetail(null);
      return;
    }
    let active = true;
    fetch(`${API_BASE}/api/v1/events/${encodeURIComponent(slug)}`, {
      signal: AbortSignal.timeout(10000),
    })
      .then(async (r) => {
        if (!r.ok) return;
        const json = (await r.json()) as LiveDetailPayload;
        if (active && json.event) setLiveDetail(json);
      })
      .catch(() => {
        // Leave null -> honest Not Found state
      });
    return () => {
      active = false;
    };
  }, [slug, demoEvent]);

  const event =
    demoEvent ??
    (liveDetail
      ? {
          id: liveDetail.event.id,
          slug: liveDetail.event.slug,
          title: liveDetail.event.title,
          organizer: liveDetail.event.organizer_name,
          summary: liveDetail.event.summary,
          description: liveDetail.event.description || liveDetail.event.summary,
          mode: liveDetail.event.mode,
          location: liveDetail.event.location ?? "Remote / Check source",
          registrationDeadline: liveDetail.event.registration_deadline
            ? liveDetail.event.registration_deadline.slice(0, 10)
            : "Not specified in source",
          startsAt: liveDetail.event.starts_at ? liveDetail.event.starts_at.slice(0, 10) : "TBD",
          endsAt: liveDetail.event.ends_at ? liveDetail.event.ends_at.slice(0, 10) : "TBD",
          teamSizeMin: 1,
          teamSizeMax: 4,
          eligibility: "Verify eligibility criteria on the official source page.",
          prizeNote: "Check official source",
          tags: [],
          requiredSkills: [],
          lifecycle: liveDetail.event.lifecycle_status,
          verification: liveDetail.event.verification_status,
          credibilityScore: liveDetail.event.credibility_score,
          credibilityNotes: [
            ...(liveDetail.event.credibility_evidence?.manually_verified
              ? [
                  `Manually verified (${liveDetail.event.credibility_evidence.verification_type ?? "official source"}). No AI credibility score fabricated.`,
                ]
              : []),
            ...(liveDetail.event.credibility_evidence?.organizer_verified
              ? [`Organizer confirmed: ${liveDetail.event.credibility_evidence.organizer_verified}`]
              : []),
            ...(liveDetail.event.credibility_evidence?.registration_status
              ? [`Registration status at check: ${liveDetail.event.credibility_evidence.registration_status}`]
              : []),
            ...(liveDetail.event.credibility_evidence?.fee_note
              ? [liveDetail.event.credibility_evidence.fee_note]
              : []),
            ...(liveDetail.event.credibility_evidence?.verified_at
              ? [`Checked at: ${liveDetail.event.credibility_evidence.verified_at.slice(0, 10)}`]
              : []),
            ...(liveDetail.event.credibility_evidence?.explanation
              ? [liveDetail.event.credibility_evidence.explanation]
              : []),
            ...(liveDetail.event.credibility_evidence?.evidence_references ?? []),
            ...(liveDetail.event.credibility_evidence?.warning_indicators ?? []).map(
              (w) => `Warning: ${w}`
            ),
          ],
          sources:
            (liveDetail.sources ?? []).length > 0
              ? liveDetail.sources.map((s) => ({
                  id: s.id,
                  platform: s.discovered_via,
                  url: s.source_url,
                  snippet: s.raw_snippet ?? "",
                  trustTier: 4,
                  discoveredVia: "tavily" as const,
                }))
              : liveDetail.event.canonical_url || liveDetail.event.credibility_evidence?.official_url
                ? [
                    {
                      id: `official-${liveDetail.event.id}`,
                      platform: "Official registration page",
                      url:
                        liveDetail.event.canonical_url ||
                        liveDetail.event.credibility_evidence?.official_url ||
                        "",
                      snippet:
                        liveDetail.event.credibility_evidence?.manually_verified
                          ? "Direct source URL verified manually (zero AI score fabricated)."
                          : "Direct canonical listing URL.",
                      trustTier: 4,
                      discoveredVia: "tavily" as const,
                    },
                  ]
                : [],
          isDemo: Boolean(liveDetail.event.is_demo),
        }
      : undefined);

  if (!event) {
    return (
      <div className="er-container py-16">
        <EmptyState
          title="Event not found"
          description="This demo listing does not exist or may have been reset."
          action={
            <Link to="/discover" className="er-btn-forest">
              Back to discovery
            </Link>
          }
        />
      </div>
    );
  }

  const isSaved = bookmarks.includes(event.id);
  const existingParticipation = participations.find((p) => p.eventId === event.id);
  const relatedTeams = teamPosts.filter((t) => t.eventId === event.id);

  function handleApply() {
    applyToEvent(event!.id, teamName);
    setAppliedToast(true);
  }

  return (
    <div className="py-10 md:py-14">
      <div className="er-container">
        <Link
          to="/discover"
          className="inline-flex items-center gap-1.5 text-[14px] font-medium mb-6"
          style={{ color: "var(--ink-secondary)", textDecoration: "none" }}
        >
          <ArrowLeft size={15} aria-hidden="true" />
          Back to discovery
        </Link>

        <div className="grid gap-10 lg:grid-cols-12">
          {/* Primary editorial column */}
          <div className="lg:col-span-8">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <StatusTag tone={verificationTone(event.verification)}>
                {formatVerificationLabel(event.verification)}
              </StatusTag>
              <StatusTag tone="neutral">{formatLifecycleLabel(event.lifecycle)}</StatusTag>
              <StatusTag tone="neutral">{formatModeLabel(event.mode)}</StatusTag>
              <span className="er-mono text-[12px]" style={{ color: "var(--ink-muted)" }}>
                {event.isDemo ? "is_demo = true" : "live source"}
              </span>
            </div>

            <h1 className="text-[clamp(2.3rem,4.4vw,3.5rem)] leading-[1.03]">{event.title}</h1>
            <p className="mt-2 text-[15px] font-medium" style={{ color: "var(--ink-secondary)" }}>
              {event.organizer}
            </p>

            <p
              className="mt-6 text-[16px] leading-[1.7]"
              style={{ color: "var(--ink-primary)" }}
            >
              {event.description}
            </p>

            {/* Credibility Evidence */}
            <section className="mt-10 pt-8" style={{ borderTop: "1px solid var(--line-subtle)" }}>
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-[2rem] leading-tight inline-flex items-center gap-2.5">
                  <ShieldCheck size={22} style={{ color: "var(--bg-forest)" }} aria-hidden="true" />
                  Credibility evidence
                </h2>
                <span className="er-mono text-[14px] font-medium">
                  {event.credibilityScore ?? "—"}/100
                </span>
              </div>

              <div className="mt-3 max-w-md">
                <ScoreMeter
                  value={event.credibilityScore ?? 0}
                  tone={
                    event.verification === "verified"
                      ? "forest"
                      : event.verification === "rejected"
                        ? "rejected"
                        : "review"
                  }
                  label="Credibility score"
                />
              </div>

              <ul className="mt-5 space-y-2.5">
                {event.credibilityNotes.map((note) => (
                  <li
                    key={note}
                    className="flex items-start gap-2.5 text-[14.5px]"
                    style={{ color: "var(--ink-secondary)" }}
                  >
                    <CheckCircle2
                      size={16}
                      className="mt-0.5 shrink-0"
                      style={{ color: "var(--bg-forest)" }}
                      aria-hidden="true"
                    />
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Source Links */}
            <section className="mt-10 pt-8" style={{ borderTop: "1px solid var(--line-subtle)" }}>
              <h2 className="text-[2rem] leading-tight">Source links</h2>
              <p className="mt-1.5 text-[14px]" style={{ color: "var(--ink-secondary)" }}>
                Canonical event deduplication merges multiple platforms into one record.
              </p>

              <div className="mt-5">
                {event.sources.map((src) => (
                  <div
                    key={src.id}
                    className="er-rule-row py-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[15px]">{src.platform}</p>
                      <p className="text-[13.5px]" style={{ color: "var(--ink-secondary)" }}>
                        {src.snippet}
                      </p>
                      <p className="er-mono text-[12px] mt-1 truncate" style={{ color: "var(--ink-muted)" }}>
                        {src.url}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 mt-2 sm:mt-0">
                      {event.isDemo ? (
                        <>
                          <StatusTag tone="neutral">Tier {src.trustTier}</StatusTag>
                          <span
                            className="inline-flex items-center gap-1 text-[12.5px]"
                            style={{ color: "var(--ink-muted)" }}
                            title="Placeholder URL in demo fixture"
                          >
                            Demo URL
                            <ExternalLink size={13} aria-hidden="true" />
                          </span>
                        </>
                      ) : (
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noreferrer"
                          className="er-btn-outline text-[12.5px] py-1.5 px-3 inline-flex items-center gap-1.5"
                        >
                          Official page
                          <ExternalLink size={13} aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Team Finder Preview */}
            <section className="mt-10 pt-8" style={{ borderTop: "1px solid var(--line-subtle)" }}>
              <div className="flex items-center justify-between">
                <h2 className="text-[2rem] leading-tight inline-flex items-center gap-2">
                  <Users size={20} style={{ color: "var(--bg-forest)" }} aria-hidden="true" />
                  Open team posts
                </h2>
                <Link
                  to="/student"
                  className="text-[13.5px] font-medium underline"
                  style={{ color: "var(--bg-forest)", textUnderlineOffset: "3px" }}
                >
                  Open team finder
                </Link>
              </div>
              {relatedTeams.length === 0 ? (
                <p className="mt-3 text-[14.5px]" style={{ color: "var(--ink-secondary)" }}>
                  {event.isDemo
                    ? "No demo team posts for this event yet. Create one inside the Student dashboard."
                    : "No team posts for this event yet. Create one inside the Student dashboard."}
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {relatedTeams.map((team) => (
                    <div key={team.id} className="er-surface p-4">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="font-semibold text-[15px]">{team.title}</p>
                        <span className="er-mono text-[12px]" style={{ color: "var(--ink-muted)" }}>
                          {team.openSlots} open
                        </span>
                      </div>
                      <p className="mt-1 text-[14px]" style={{ color: "var(--ink-secondary)" }}>
                        {team.description}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Sticky action sidebar */}
          <aside className="lg:col-span-4">
            <div className="er-surface p-6 lg:sticky lg:top-6" style={{ backgroundColor: "var(--bg-paper)" }}>
              <dl className="space-y-4 text-[14px]">
                <div className="flex justify-between gap-4 pb-3" style={{ borderBottom: "1px solid var(--line-subtle)" }}>
                  <dt style={{ color: "var(--ink-muted)" }}>Registration closes</dt>
                  <dd className="er-mono font-medium">{event.registrationDeadline}</dd>
                </div>
                <div className="flex justify-between gap-4 pb-3" style={{ borderBottom: "1px solid var(--line-subtle)" }}>
                  <dt style={{ color: "var(--ink-muted)" }}>Dates</dt>
                  <dd className="er-mono text-right">
                    {event.startsAt} to {event.endsAt}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 pb-3" style={{ borderBottom: "1px solid var(--line-subtle)" }}>
                  <dt style={{ color: "var(--ink-muted)" }}>Location</dt>
                  <dd className="font-medium text-right">{event.location}</dd>
                </div>
                <div className="flex justify-between gap-4 pb-3" style={{ borderBottom: "1px solid var(--line-subtle)" }}>
                  <dt style={{ color: "var(--ink-muted)" }}>Team size</dt>
                  <dd className="er-mono">
                    {event.teamSizeMin}–{event.teamSizeMax} members
                  </dd>
                </div>
                <div>
                  <dt style={{ color: "var(--ink-muted)" }}>Eligibility</dt>
                  <dd className="mt-1" style={{ color: "var(--ink-secondary)" }}>
                    {event.eligibility}
                  </dd>
                </div>
              </dl>

              <div className="mt-6 pt-5 space-y-3" style={{ borderTop: "1px solid var(--line-subtle)" }}>
                {existingParticipation ? (
                  <div
                    className="p-3.5 rounded-sm text-[13.5px]"
                    style={{
                      backgroundColor: "var(--status-verified-bg)",
                      color: "var(--status-verified)",
                    }}
                  >
                    <strong>Recorded in demo state:</strong> status is{" "}
                    <span className="er-mono">{existingParticipation.status}</span> (team:{" "}
                    {existingParticipation.teamName}).
                  </div>
                ) : event.lifecycle === "registration_open" ? (
                  <>
                    <div>
                      <label htmlFor="team-name-input" className="block text-[13px] font-medium mb-1">
                        Team name (optional)
                      </label>
                      <input
                        id="team-name-input"
                        type="text"
                        value={teamName}
                        onChange={(e) => setTeamName(e.target.value)}
                        placeholder="Solo / TBD"
                        className="er-input text-[14px]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleApply}
                      className="er-btn-forest w-full"
                    >
                      {event.isDemo ? "Track demo application" : "Track application"}
                    </button>
                  </>
                ) : (
                  <p className="text-[13.5px]" style={{ color: "var(--ink-secondary)" }}>
                    Registration is closed. Existing participation records and certificates remain
                    preserved.
                  </p>
                )}

                {appliedToast && (
                  <p className="text-[13px]" style={{ color: "var(--status-verified)" }}>
                    {event.isDemo
                      ? "Added to Student dashboard Applications tab (local demo state)."
                      : "Saved to your workspace Applications tab."}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => toggleBookmark(event.id)}
                  aria-pressed={isSaved}
                  className="er-btn-outline w-full"
                >
                  <Bookmark size={15} fill={isSaved ? "currentColor" : "none"} aria-hidden="true" />
                  {isSaved ? "Saved to bookmarks" : "Bookmark event"}
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
