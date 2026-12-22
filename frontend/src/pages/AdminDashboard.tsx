import { useEffect, useState } from "react";
import { DashboardShell } from "../components/DashboardShell";
import { EmptyState, ScoreMeter, StatusTag, verificationTone } from "../components/UIPrimitives";
import { useAuth } from "../context/AuthContext";
import { useDemoState } from "../context/DemoStateContext";
import {
  INITIAL_API_BUDGETS,
  INITIAL_PLATFORM_SOURCES,
  formatLifecycleLabel,
  formatVerificationLabel,
  type VerificationStatus,
} from "../data/demoData";

interface LiveQueueItem {
  id: string;
  slug: string;
  title: string;
  organizer_name: string;
  canonical_url: string;
  lifecycle_status: string;
  verification_status: VerificationStatus;
  credibility_score: number | null;
  credibility_evidence?: {
    confidence?: string;
    explanation?: string;
    warning_indicators?: string[];
    evidence_references?: string[];
  };
}

interface LiveReviewRow {
  id: string;
  event_id: string;
  previous_status: string;
  new_status: VerificationStatus;
  notes: string;
  created_at: string;
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "";

export function AdminDashboard() {
  const { session, profile } = useAuth();
  const { events, reviewEvent, reviewLogs, updateEventLifecycle } = useDemoState();
  const [tab, setTab] = useState("queue");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [liveQueue, setLiveQueue] = useState<LiveQueueItem[] | null>(null);
  const [liveReviews, setLiveReviews] = useState<LiveReviewRow[] | null>(null);
  const [liveMessage, setLiveMessage] = useState<string | null>(null);
  const [liveBudgets, setLiveBudgets] = useState<{
    tavily?: { dailyUsed: number; dailyLimit: number; monthlyUsed: number; devCeiling: number; remainingForDev: number };
    gemini?: { dailyUsed: number; dailyLimit: number; monthlyUsed: number; devCeiling: number; remainingForDev: number };
  } | null>(null);

  const isLiveAdmin = Boolean(
    API_BASE && session?.access_token && profile?.role === "platform_admin"
  );

  async function refreshLiveAdmin() {
    if (!isLiveAdmin || !session) return;
    const headers = { Authorization: `Bearer ${session.access_token}` };
    const [qRes, rRes, bRes] = await Promise.all([
      fetch(`${API_BASE}/api/v1/admin/events/queue`, { headers }),
      fetch(`${API_BASE}/api/v1/admin/reviews`, { headers }),
      fetch(`${API_BASE}/api/v1/discovery/budget`, { headers }),
    ]);
    if (qRes.ok) {
      const qJson = (await qRes.json()) as { items?: LiveQueueItem[] };
      setLiveQueue(qJson.items ?? []);
    }
    if (rRes.ok) {
      const rJson = (await rRes.json()) as { items?: LiveReviewRow[] };
      setLiveReviews(rJson.items ?? []);
    }
    if (bRes.ok) {
      const bJson = (await bRes.json()) as typeof liveBudgets;
      setLiveBudgets(bJson);
    }
  }

  useEffect(() => {
    void refreshLiveAdmin();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLiveAdmin]);

  async function handleLiveDecision(eventId: string, decision: VerificationStatus) {
    if (!isLiveAdmin || !session) return;
    const noteText = (notes[eventId] ?? "").trim() || `Moderator marked ${decision}.`;
    if (noteText.length < 5) {
      setLiveMessage("Please enter a review note (at least 5 characters).");
      return;
    }
    const res = await fetch(`${API_BASE}/api/v1/admin/events/${encodeURIComponent(eventId)}/review`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ decision, notes: noteText }),
    });
    if (res.ok) {
      setLiveMessage(`Saved moderation decision: ${decision} (audit row recorded).`);
      await refreshLiveAdmin();
    } else {
      setLiveMessage("Moderation request rejected by server.");
    }
  }

  const demoQueue = events.filter(
    (e) => e.verification === "needs_review" || e.verification === "pending"
  );
  const queueCount = isLiveAdmin && liveQueue ? liveQueue.length : demoQueue.length;
  const reviewsCount = isLiveAdmin && liveReviews ? liveReviews.length : reviewLogs.length;

  return (
    <DashboardShell
      roleLabel={isLiveAdmin ? "Platform admin (LIVE Supabase)" : "Platform admin workspace"}
      title="Verification queue & API budgets"
      subtitle="Human-in-the-loop review for uncertain events, lifecycle archiving controls, and free-tier quota guardrails."
      activeTab={tab}
      onTabChange={setTab}
      tabs={[
        { id: "queue", label: "Review queue", count: queueCount },
        { id: "events", label: "All events", count: events.length },
        { id: "budgets", label: "API usage & budgets" },
        { id: "logs", label: "Review log", count: reviewsCount },
      ]}
    >
      {liveMessage && (
        <div
          className="mb-4 p-3 rounded-sm text-[13.5px]"
          style={{ backgroundColor: "var(--bg-sand)", color: "var(--ink-primary)" }}
        >
          {liveMessage}
        </div>
      )}

      {tab === "queue" && (
        <div className="space-y-5">
          {isLiveAdmin && liveQueue ? (
            liveQueue.length === 0 ? (
              <EmptyState
                title="Live queue is clear"
                description="All discovered events in Supabase have been moderated."
              />
            ) : (
              liveQueue.map((item) => (
                <div key={item.id} className="er-surface p-6">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <StatusTag tone={verificationTone(item.verification_status)}>
                      {formatVerificationLabel(item.verification_status)}
                    </StatusTag>
                    <span className="er-mono text-[12px]" style={{ color: "var(--ink-muted)" }}>
                      score {item.credibility_score ?? "pending"}/100
                      {item.credibility_evidence?.confidence
                        ? ` · ${item.credibility_evidence.confidence} confidence`
                        : ""}
                    </span>
                  </div>
                  <h2 className="text-[1.75rem] leading-tight">{item.title}</h2>
                  <p className="text-[13.5px]" style={{ color: "var(--ink-muted)" }}>
                    {item.organizer_name} ·{" "}
                    <a href={item.canonical_url} target="_blank" rel="noreferrer" className="underline">
                      Official source
                    </a>
                  </p>
                  {item.credibility_evidence?.explanation && (
                    <p className="mt-2.5 text-[14px]" style={{ color: "var(--ink-secondary)" }}>
                      <strong>Advisory AI note:</strong> {item.credibility_evidence.explanation}
                    </p>
                  )}
                  {item.credibility_evidence?.warning_indicators?.length ? (
                    <ul className="mt-2 space-y-1 text-[13.5px]" style={{ color: "var(--status-review)" }}>
                      {item.credibility_evidence.warning_indicators.map((w) => (
                        <li key={w}>! {w}</li>
                      ))}
                    </ul>
                  ) : null}
                  <div className="mt-4 pt-4 space-y-3" style={{ borderTop: "1px solid var(--line-subtle)" }}>
                    <input
                      id={`live-review-note-${item.id}`}
                      name={`reviewNote-${item.id}`}
                      type="text"
                      value={notes[item.id] ?? ""}
                      onChange={(e) => setNotes((p) => ({ ...p, [item.id]: e.target.value }))}
                      placeholder="Required human review note..."
                      className="er-input text-[14px]"
                      aria-label={`Review note for ${item.title}`}
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void handleLiveDecision(item.id, "verified")}
                        className="er-btn-forest text-[13px] py-1.5 px-3.5"
                      >
                        Approve &amp; publish
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleLiveDecision(item.id, "needs_review")}
                        className="er-btn-outline text-[13px] py-1.5 px-3.5"
                      >
                        Hold for review
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleLiveDecision(item.id, "rejected")}
                        className="er-btn-outline text-[13px] py-1.5 px-3.5"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )
          ) : demoQueue.length === 0 ? (
            <EmptyState
              title="Queue is clear"
              description="No pending or flagged demo listings remain in the moderation queue."
            />
          ) : (
            demoQueue.map((event) => (
              <div key={event.id} className="er-surface p-6">
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <StatusTag tone={verificationTone(event.verification)}>
                    {formatVerificationLabel(event.verification)}
                  </StatusTag>
                  <span className="er-mono text-[12px]" style={{ color: "var(--ink-muted)" }}>
                    score {event.credibilityScore ?? "pending"}/100 · demo fixture
                  </span>
                </div>
                <h2 className="text-[1.75rem] leading-tight">{event.title}</h2>
                <p className="text-[13.5px]" style={{ color: "var(--ink-muted)" }}>
                  {event.organizer}
                </p>
                <ul className="mt-3 space-y-1 text-[14px]" style={{ color: "var(--ink-secondary)" }}>
                  {event.credibilityNotes.map((note) => (
                    <li key={note}>• {note}</li>
                  ))}
                </ul>
                <div className="mt-4 pt-4 space-y-3" style={{ borderTop: "1px solid var(--line-subtle)" }}>
                  <input
                    id={`demo-review-note-${event.id}`}
                    name={`demoReviewNote-${event.id}`}
                    type="text"
                    value={notes[event.id] ?? ""}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [event.id]: e.target.value }))}
                    placeholder="Moderator review note..."
                    className="er-input text-[14px]"
                    aria-label={`Review note for ${event.title}`}
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        reviewEvent(
                          event.id,
                          "verified",
                          notes[event.id] || "Verified against institutional evidence (demo)."
                        )
                      }
                      className="er-btn-forest text-[13px] py-1.5 px-3.5"
                    >
                      Approve &amp; verify
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        reviewEvent(
                          event.id,
                          "rejected",
                          notes[event.id] || "Insufficient organizer credibility (demo)."
                        )
                      }
                      className="er-btn-outline text-[13px] py-1.5 px-3.5"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "events" && (
        <div className="er-surface er-table-scroll">
          <table className="w-full text-left border-collapse text-[14px]">
            <thead>
              <tr style={{ backgroundColor: "var(--bg-sand)", borderBottom: "1px solid var(--line-subtle)" }}>
                <th className="py-3 px-4 font-semibold">Event</th>
                <th className="py-3 px-4 font-semibold">Verification</th>
                <th className="py-3 px-4 font-semibold">Lifecycle</th>
                <th className="py-3 px-4 font-semibold text-right">Archive action</th>
              </tr>
            </thead>
            <tbody>
              {events.map((ev) => (
                <tr key={ev.id} style={{ borderBottom: "1px solid var(--line-subtle)" }}>
                  <td className="py-3.5 px-4">
                    <p className="font-medium">{ev.title}</p>
                    <p className="text-[12.5px]" style={{ color: "var(--ink-muted)" }}>
                      {ev.organizer}
                    </p>
                  </td>
                  <td className="py-3.5 px-4">
                    <StatusTag tone={verificationTone(ev.verification)}>
                      {formatVerificationLabel(ev.verification)}
                    </StatusTag>
                  </td>
                  <td className="py-3.5 px-4" style={{ color: "var(--ink-secondary)" }}>
                    {formatLifecycleLabel(ev.lifecycle)}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    {ev.lifecycle !== "archived" ? (
                      <button
                        type="button"
                        onClick={() => updateEventLifecycle(ev.id, "archived")}
                        className="er-btn-outline text-[12.5px] py-1 px-3"
                      >
                        Archive
                      </button>
                    ) : (
                      <span className="er-mono text-[12px]" style={{ color: "var(--ink-muted)" }}>
                        Retained
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "budgets" && (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            {(liveBudgets
              ? [
                  {
                    provider: "Tavily",
                    purpose: "Approved multi-source discovery (10% dev cap = 100/1000)",
                    dailyUsed: liveBudgets.tavily?.dailyUsed ?? 0,
                    dailyLimit: liveBudgets.tavily?.dailyLimit ?? 25,
                    monthlyUsed: liveBudgets.tavily?.monthlyUsed ?? 0,
                    monthlyLimit: liveBudgets.tavily?.devCeiling ?? 100,
                  },
                  {
                    provider: "Gemini",
                    purpose: "Advisory credibility engine (gemini-2.5-flash)",
                    dailyUsed: liveBudgets.gemini?.dailyUsed ?? 0,
                    dailyLimit: liveBudgets.gemini?.dailyLimit ?? 50,
                    monthlyUsed: liveBudgets.gemini?.monthlyUsed ?? 0,
                    monthlyLimit: liveBudgets.gemini?.devCeiling ?? 10,
                  },
                ]
              : INITIAL_API_BUDGETS
            ).map((b) => (
              <div key={b.provider} className="er-surface p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-[1.7rem] leading-tight">{b.provider}</h2>
                    <p className="text-[13.5px]" style={{ color: "var(--ink-secondary)" }}>
                      {b.purpose}
                    </p>
                  </div>
                  <StatusTag tone="neutral">{liveBudgets ? "Live ledger" : "Demo cap"}</StatusTag>
                </div>

                <div className="space-y-2.5 text-[13px]">
                  <div>
                    <div className="flex justify-between mb-1">
                      <span style={{ color: "var(--ink-muted)" }}>Daily quota</span>
                      <span className="er-mono">
                        {b.dailyUsed} / {b.dailyLimit}
                      </span>
                    </div>
                    <ScoreMeter value={b.dailyUsed} max={b.dailyLimit} tone="forest" label={`${b.provider} daily quota`} />
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span style={{ color: "var(--ink-muted)" }}>Dev cap used</span>
                      <span className="er-mono">
                        {b.monthlyUsed} / {b.monthlyLimit}
                      </span>
                    </div>
                    <ScoreMeter value={b.monthlyUsed} max={b.monthlyLimit} tone="forest" label={`${b.provider} dev cap`} />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="er-surface er-table-scroll">
            <table className="w-full text-left border-collapse text-[14px]">
              <thead>
                <tr style={{ backgroundColor: "var(--bg-sand)", borderBottom: "1px solid var(--line-subtle)" }}>
                  <th className="py-3 px-4 font-semibold">Discovery source</th>
                  <th className="py-3 px-4 font-semibold">Domain</th>
                  <th className="py-3 px-4 font-semibold">Trust tier</th>
                  <th className="py-3 px-4 font-semibold">Integration</th>
                </tr>
              </thead>
              <tbody>
                {INITIAL_PLATFORM_SOURCES.map((src) => (
                  <tr key={src.name} style={{ borderBottom: "1px solid var(--line-subtle)" }}>
                    <td className="py-3 px-4 font-medium">{src.name}</td>
                    <td className="py-3 px-4 er-mono text-[12.5px]">{src.domain}</td>
                    <td className="py-3 px-4 er-mono text-[12.5px]">Tier {src.trustTier}</td>
                    <td className="py-3 px-4" style={{ color: "var(--ink-secondary)" }}>
                      {src.mode}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "logs" && (
        <div>
          <h2 className="text-[1.8rem] mb-4">Moderator review log</h2>
          {isLiveAdmin && liveReviews ? (
            liveReviews.length === 0 ? (
              <EmptyState
                title="No live review decisions yet"
                description="Approve or reject an event in the Review queue to record an immutable event_reviews audit entry."
              />
            ) : (
              liveReviews.map((log) => (
                <div key={log.id} className="er-rule-row py-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-semibold text-[15px] er-mono text-[13px]">{log.event_id}</p>
                    <p className="text-[13.5px]" style={{ color: "var(--ink-secondary)" }}>
                      {log.notes}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <StatusTag tone={verificationTone(log.new_status)}>
                      {log.previous_status} → {formatVerificationLabel(log.new_status)}
                    </StatusTag>
                    <span className="er-mono text-[12px]" style={{ color: "var(--ink-muted)" }}>
                      {log.created_at.slice(0, 16).replace("T", " ")}
                    </span>
                  </div>
                </div>
              ))
            )
          ) : reviewLogs.length === 0 ? (
            <EmptyState
              title="No review decisions yet"
              description="Approve or reject an event in the Review queue to record an immutable audit entry here."
            />
          ) : (
            reviewLogs.map((log) => (
              <div key={log.id} className="er-rule-row py-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold text-[15px]">{log.eventTitle}</p>
                  <p className="text-[13.5px]" style={{ color: "var(--ink-secondary)" }}>
                    {log.note}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <StatusTag tone={verificationTone(log.decision)}>
                    {formatVerificationLabel(log.decision)}
                  </StatusTag>
                  <span className="er-mono text-[12px]" style={{ color: "var(--ink-muted)" }}>
                    {log.reviewedAt}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </DashboardShell>
  );
}
