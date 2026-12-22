import { useState } from "react";
import { DashboardShell } from "../components/DashboardShell";
import { EmptyState, ScoreMeter, StatusTag, verificationTone } from "../components/UIPrimitives";
import { useDemoState } from "../context/DemoStateContext";
import {
  INITIAL_API_BUDGETS,
  INITIAL_PLATFORM_SOURCES,
  formatLifecycleLabel,
  formatVerificationLabel,
} from "../data/demoData";

export function AdminDashboard() {
  const { events, reviewEvent, reviewLogs, updateEventLifecycle } = useDemoState();
  const [tab, setTab] = useState("queue");
  const [notes, setNotes] = useState<Record<string, string>>({});

  const queue = events.filter(
    (e) => e.verification === "needs_review" || e.verification === "pending"
  );

  return (
    <DashboardShell
      roleLabel="Platform admin workspace"
      title="Verification queue & API budgets"
      subtitle="Human-in-the-loop review for uncertain events, lifecycle archiving controls, and free-tier quota guardrails."
      activeTab={tab}
      onTabChange={setTab}
      tabs={[
        { id: "queue", label: "Review queue", count: queue.length },
        { id: "events", label: "All events", count: events.length },
        { id: "budgets", label: "API usage & budgets" },
        { id: "logs", label: "Review log", count: reviewLogs.length },
      ]}
    >
      {tab === "queue" && (
        <div className="space-y-5">
          {queue.length === 0 ? (
            <EmptyState
              title="Queue is clear"
              description="No pending or flagged demo listings remain in the moderation queue."
            />
          ) : (
            queue.map((event) => (
              <div key={event.id} className="er-surface p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <StatusTag tone={verificationTone(event.verification)}>
                        {formatVerificationLabel(event.verification)}
                      </StatusTag>
                      <span className="er-mono text-[12px]" style={{ color: "var(--ink-muted)" }}>
                        score {event.credibilityScore ?? "pending"}/100
                      </span>
                    </div>
                    <h2 className="text-[1.75rem] leading-tight">{event.title}</h2>
                    <p className="text-[13.5px]" style={{ color: "var(--ink-muted)" }}>
                      {event.organizer}
                    </p>
                  </div>
                </div>

                <ul className="mt-3 space-y-1 text-[14px]" style={{ color: "var(--ink-secondary)" }}>
                  {event.credibilityNotes.map((note) => (
                    <li key={note}>• {note}</li>
                  ))}
                </ul>

                <div className="mt-4 pt-4 space-y-3" style={{ borderTop: "1px solid var(--line-subtle)" }}>
                  <input
                    type="text"
                    value={notes[event.id] ?? ""}
                    onChange={(e) =>
                      setNotes((prev) => ({ ...prev, [event.id]: e.target.value }))
                    }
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
          <p className="text-[14.5px]" style={{ color: "var(--ink-secondary)" }}>
            Tavily and Gemini are intentionally not invoked in Phase 2. Budget limits below match{" "}
            <code className="er-mono">.env.example</code> defaults and backend{" "}
            <code className="er-mono">/api/health</code> config.
          </p>

          <div className="grid gap-4 md:grid-cols-2">
            {INITIAL_API_BUDGETS.map((b) => (
              <div key={b.provider} className="er-surface p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-[1.7rem] leading-tight">{b.provider}</h2>
                    <p className="text-[13.5px]" style={{ color: "var(--ink-secondary)" }}>
                      {b.purpose}
                    </p>
                  </div>
                  <StatusTag tone="neutral">Not called</StatusTag>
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
                      <span style={{ color: "var(--ink-muted)" }}>Monthly quota</span>
                      <span className="er-mono">
                        {b.monthlyUsed} / {b.monthlyLimit}
                      </span>
                    </div>
                    <ScoreMeter value={b.monthlyUsed} max={b.monthlyLimit} tone="forest" label={`${b.provider} monthly quota`} />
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
          <h2 className="text-[1.8rem] mb-4">Moderator review log (local session)</h2>
          {reviewLogs.length === 0 ? (
            <EmptyState
              title="No review decisions yet"
              description="Approve or reject an event in the Review queue to record an immutable audit entry here."
            />
          ) : (
            reviewLogs.map((log) => (
              <div
                key={log.id}
                className="er-rule-row py-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between"
              >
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
