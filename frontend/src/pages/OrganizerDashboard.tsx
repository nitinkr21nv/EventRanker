import { useEffect, useState, type FormEvent } from "react";
import { DashboardShell } from "../components/DashboardShell";
import { EmptyState, StatusTag, verificationTone } from "../components/UIPrimitives";
import { useAuth } from "../context/AuthContext";
import {
  formatLifecycleLabel,
  formatModeLabel,
  formatVerificationLabel,
  type EventLifecycle,
  type EventMode,
  type VerificationStatus,
} from "../data/demoData";

interface OrganizerEvent {
  id: string;
  slug: string;
  title: string;
  organizer_name: string;
  canonical_url: string;
  summary: string;
  mode: EventMode;
  location: string | null;
  registration_deadline: string | null;
  prize_pool_text: string | null;
  eligibility_text: string | null;
  required_skills: string[];
  lifecycle_status: EventLifecycle;
  verification_status: VerificationStatus;
  credibility_score: number | null;
  created_at: string;
}

interface ReviewEntry {
  id: string;
  previous_status: string;
  new_status: VerificationStatus;
  notes: string;
  created_at: string;
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "";

export function OrganizerDashboard() {
  const { session, profile } = useAuth();
  const [tab, setTab] = useState("submissions");
  const [events, setEvents] = useState<OrganizerEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [reviewsByEvent, setReviewsByEvent] = useState<Record<string, ReviewEntry[]>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Submission form
  const [title, setTitle] = useState("");
  const [orgName, setOrgName] = useState("");
  const [canonicalUrl, setCanonicalUrl] = useState("");
  const [summary, setSummary] = useState("");
  const [mode, setMode] = useState<EventMode>("online");
  const [location, setLocation] = useState("");
  const [deadline, setDeadline] = useState("");
  const [eligibility, setEligibility] = useState("");
  const [prizes, setPrizes] = useState("");
  const [skillsText, setSkillsText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isLiveOrganizer = Boolean(
    API_BASE &&
      session?.access_token &&
      (profile?.role === "organizer" || profile?.role === "platform_admin")
  );

  async function fetchOwnedEvents() {
    if (!isLiveOrganizer || !session) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api/v1/organizer/events`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (!res.ok) throw new Error("Could not load organizer submissions.");
      const json = (await res.json()) as { items?: OrganizerEvent[] };
      setEvents(json.items ?? []);
    } catch {
      setError("Failed to load owned events from the backend.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchOwnedEvents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLiveOrganizer]);

  async function loadReviews(eventId: string) {
    if (!isLiveOrganizer || !session) return;
    const res = await fetch(`${API_BASE}/api/v1/organizer/events/${encodeURIComponent(eventId)}/reviews`, {
      headers: { Authorization: `Bearer ${session.access_token}` },
    });
    if (res.ok) {
      const json = (await res.json()) as { items?: ReviewEntry[] };
      setReviewsByEvent((prev) => ({ ...prev, [eventId]: json.items ?? [] }));
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setNotice(null);
    setError(null);

    if (!isLiveOrganizer || !session) {
      setError("Sign in as an authorized Organizer account to submit live events.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/organizer/events`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          title: title.trim(),
          organizer_name: orgName.trim(),
          canonical_url: canonicalUrl.trim(),
          summary: summary.trim(),
          mode,
          location: location.trim() || null,
          registration_deadline: deadline ? `${deadline}T23:59:59Z` : null,
          eligibility_text: eligibility.trim() || null,
          prize_pool_text: prizes.trim() || null,
          required_skills: skillsText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          tags: ["Organizer Submitted"],
        }),
      });
      const json = (await res.json()) as { message?: string };
      if (!res.ok) {
        setError(json.message || "Submission rejected.");
      } else {
        setNotice("Event submitted as Pending review. A platform admin must approve before publication.");
        setTitle("");
        setOrgName("");
        setCanonicalUrl("");
        setSummary("");
        setLocation("");
        setDeadline("");
        setEligibility("");
        setPrizes("");
        setSkillsText("");
        setTab("submissions");
        await fetchOwnedEvents();
      }
    } catch {
      setError("Network error submitting event.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <DashboardShell
      roleLabel={isLiveOrganizer ? "Organizer workspace (LIVE)" : "Organizer workspace"}
      title="Submit & track hackathons"
      subtitle="All organizer submissions enter strictly as pending review. Organizers cannot approve their own listings."
      activeTab={tab}
      onTabChange={setTab}
      tabs={[
        { id: "submissions", label: "My submissions", count: events.length },
        { id: "submit", label: "Submit new event" },
      ]}
    >
      {error && (
        <div role="alert" className="mb-4 p-3 rounded-sm text-[13.5px]" style={{ backgroundColor: "var(--status-rejected-bg)", color: "var(--status-rejected)" }}>
          {error}
        </div>
      )}
      {notice && (
        <div className="mb-4 p-3 rounded-sm text-[13.5px]" style={{ backgroundColor: "var(--status-verified-bg)", color: "var(--status-verified)" }}>
          {notice}
        </div>
      )}

      {tab === "submissions" && (
        <div className="space-y-4">
          {loading ? (
            <p className="text-[14px]" style={{ color: "var(--ink-secondary)" }}>
              Loading owned submissions...
            </p>
          ) : events.length === 0 ? (
            <EmptyState
              title="No submissions yet"
              description={
                isLiveOrganizer
                  ? "Submit your first official hackathon listing to send it to the Platform Admin moderation queue."
                  : "Sign in with an Organizer account to manage real submissions."
              }
              action={
                <button type="button" onClick={() => setTab("submit")} className="er-btn-forest">
                  Submit event
                </button>
              }
            />
          ) : (
            events.map((ev) => (
              <div key={ev.id} className="er-surface p-5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-2">
                    <StatusTag tone={verificationTone(ev.verification_status)}>
                      {formatVerificationLabel(ev.verification_status)}
                    </StatusTag>
                    <StatusTag tone="neutral">{formatLifecycleLabel(ev.lifecycle_status)}</StatusTag>
                    <StatusTag tone="neutral">{formatModeLabel(ev.mode)}</StatusTag>
                  </div>
                  <span className="er-mono text-[12px]" style={{ color: "var(--ink-muted)" }}>
                    score {ev.credibility_score ?? "pending"}/100
                  </span>
                </div>
                <h2 className="text-[1.65rem] leading-tight">{ev.title}</h2>
                <p className="text-[13.5px]" style={{ color: "var(--ink-secondary)" }}>
                  {ev.summary}
                </p>
                <div className="flex flex-wrap items-center gap-4 pt-2 text-[13px]" style={{ borderTop: "1px solid var(--line-subtle)" }}>
                  <a href={ev.canonical_url} target="_blank" rel="noreferrer" className="underline" style={{ color: "var(--bg-forest)" }}>
                    Official registration link
                  </a>
                  <button
                    type="button"
                    onClick={() => void loadReviews(ev.id)}
                    className="er-btn-outline py-1 px-2.5 text-[12.5px]"
                  >
                    View moderation history
                  </button>
                </div>
                {reviewsByEvent[ev.id] && (
                  <div className="pt-2 space-y-1 text-[13px]" style={{ color: "var(--ink-secondary)" }}>
                    {reviewsByEvent[ev.id].length === 0 ? (
                      <p>No moderator decisions recorded yet.</p>
                    ) : (
                      reviewsByEvent[ev.id].map((r) => (
                        <p key={r.id}>
                          <strong>
                            {r.previous_status} → {r.new_status}:
                          </strong>{" "}
                          {r.notes} ({r.created_at.slice(0, 10)})
                        </p>
                      ))
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === "submit" && (
        <form onSubmit={handleSubmit} className="er-surface p-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="org-ev-title" className="block text-[13.5px] font-medium mb-1">
                Event title
              </label>
              <input id="org-ev-title" className="er-input" value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>
            <div>
              <label htmlFor="org-ev-org" className="block text-[13.5px] font-medium mb-1">
                Organizer name
              </label>
              <input id="org-ev-org" className="er-input" value={orgName} onChange={(e) => setOrgName(e.target.value)} required />
            </div>
          </div>
          <div>
            <label htmlFor="org-ev-url" className="block text-[13.5px] font-medium mb-1">
              Official registration URL
            </label>
            <input id="org-ev-url" type="url" className="er-input" placeholder="https://..." value={canonicalUrl} onChange={(e) => setCanonicalUrl(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="org-ev-summary" className="block text-[13.5px] font-medium mb-1">
              Summary
            </label>
            <textarea id="org-ev-summary" rows={3} className="er-input" value={summary} onChange={(e) => setSummary(e.target.value)} required />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="org-ev-mode" className="block text-[13.5px] font-medium mb-1">Mode</label>
              <select id="org-ev-mode" className="er-input" value={mode} onChange={(e) => setMode(e.target.value as EventMode)}>
                <option value="online">Online</option>
                <option value="hybrid">Hybrid</option>
                <option value="offline">In-person</option>
              </select>
            </div>
            <div>
              <label htmlFor="org-ev-loc" className="block text-[13.5px] font-medium mb-1">Location</label>
              <input id="org-ev-loc" className="er-input" value={location} onChange={(e) => setLocation(e.target.value)} />
            </div>
            <div>
              <label htmlFor="org-ev-dl" className="block text-[13.5px] font-medium mb-1">Deadline</label>
              <input id="org-ev-dl" type="date" className="er-input" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="org-ev-elig" className="block text-[13.5px] font-medium mb-1">Eligibility criteria</label>
              <input id="org-ev-elig" className="er-input" value={eligibility} onChange={(e) => setEligibility(e.target.value)} placeholder="Open to students graduating 2026-2029" />
            </div>
            <div>
              <label htmlFor="org-ev-prize" className="block text-[13.5px] font-medium mb-1">Prize pool (official only)</label>
              <input id="org-ev-prize" className="er-input" value={prizes} onChange={(e) => setPrizes(e.target.value)} />
            </div>
          </div>
          <div>
            <label htmlFor="org-ev-skills" className="block text-[13.5px] font-medium mb-1">Skills (comma-separated)</label>
            <input id="org-ev-skills" className="er-input" value={skillsText} onChange={(e) => setSkillsText(e.target.value)} placeholder="React, Python, SQL" />
          </div>
          <button type="submit" disabled={submitting} className="er-btn-forest">
            {submitting ? "Submitting..." : "Submit for moderator review"}
          </button>
        </form>
      )}
    </DashboardShell>
  );
}
