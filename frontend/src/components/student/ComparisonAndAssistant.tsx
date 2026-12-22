import { useState, type FormEvent } from "react";
import { MessageSquare, Scale } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import type { DemoEvent } from "../../data/demoData";
import { formatModeLabel, formatVerificationLabel } from "../../data/demoData";
import { StatusTag, verificationTone } from "../UIPrimitives";

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "";

export function OpportunityComparison({ events }: { events: DemoEvent[] }) {
  const [selectedIds, setSelectedIds] = useState<string[]>(
    events.slice(0, 2).map((e) => e.id)
  );

  function toggleEvent(id: string) {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return prev; // Max 3 compared events
      return [...prev, id];
    });
  }

  const compared = events.filter((e) => selectedIds.includes(e.id));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[1.75rem] inline-flex items-center gap-2">
          <Scale size={19} style={{ color: "var(--bg-forest)" }} aria-hidden="true" />
          Compare up to 3 opportunities
        </h2>
        <span className="er-mono text-[12px]" style={{ color: "var(--ink-muted)" }}>
          {selectedIds.length} / 3 selected
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {events.slice(0, 6).map((ev) => {
          const active = selectedIds.includes(ev.id);
          const disabled = !active && selectedIds.length >= 3;
          return (
            <button
              key={ev.id}
              type="button"
              onClick={() => toggleEvent(ev.id)}
              disabled={disabled}
              aria-pressed={active}
              className={
                active
                  ? "er-btn-forest py-1.5 px-3 text-[13px]"
                  : "er-btn-outline py-1.5 px-3 text-[13px] disabled:opacity-45"
              }
            >
              {ev.title}
            </button>
          );
        })}
      </div>

      {compared.length > 0 && (
        <div className="er-surface er-table-scroll">
          <table className="w-full text-left border-collapse text-[13.5px]">
            <thead>
              <tr style={{ backgroundColor: "var(--bg-sand)", borderBottom: "1px solid var(--line-subtle)" }}>
                <th className="py-3 px-4 font-semibold">Factor</th>
                {compared.map((ev) => (
                  <th key={ev.id} className="py-3 px-4 font-semibold min-w-[180px]">
                    {ev.title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr style={{ borderBottom: "1px solid var(--line-subtle)" }}>
                <td className="py-3 px-4 font-medium" style={{ color: "var(--ink-muted)" }}>Verification</td>
                {compared.map((ev) => (
                  <td key={ev.id} className="py-3 px-4">
                    <StatusTag tone={verificationTone(ev.verification)}>
                      {formatVerificationLabel(ev.verification)}
                    </StatusTag>
                  </td>
                ))}
              </tr>
              <tr style={{ borderBottom: "1px solid var(--line-subtle)" }}>
                <td className="py-3 px-4 font-medium" style={{ color: "var(--ink-muted)" }}>Credibility</td>
                {compared.map((ev) => (
                  <td key={ev.id} className="py-3 px-4 er-mono">
                    {ev.credibilityScore !== null ? `${ev.credibilityScore}/100` : "Not scored"}
                  </td>
                ))}
              </tr>
              <tr style={{ borderBottom: "1px solid var(--line-subtle)" }}>
                <td className="py-3 px-4 font-medium" style={{ color: "var(--ink-muted)" }}>EventRank Score</td>
                {compared.map((ev) => (
                  <td key={ev.id} className="py-3 px-4 er-mono">
                    {ev.matchScore !== undefined ? `${ev.matchScore}%` : "Not specified"}
                  </td>
                ))}
              </tr>
              <tr style={{ borderBottom: "1px solid var(--line-subtle)" }}>
                <td className="py-3 px-4 font-medium" style={{ color: "var(--ink-muted)" }}>Mode &amp; Location</td>
                {compared.map((ev) => (
                  <td key={ev.id} className="py-3 px-4">
                    {formatModeLabel(ev.mode)} · {ev.location || "Not specified"}
                  </td>
                ))}
              </tr>
              <tr style={{ borderBottom: "1px solid var(--line-subtle)" }}>
                <td className="py-3 px-4 font-medium" style={{ color: "var(--ink-muted)" }}>Deadline</td>
                {compared.map((ev) => (
                  <td key={ev.id} className="py-3 px-4 er-mono">
                    {ev.registrationDeadline || "Not specified"}
                  </td>
                ))}
              </tr>
              <tr style={{ borderBottom: "1px solid var(--line-subtle)" }}>
                <td className="py-3 px-4 font-medium" style={{ color: "var(--ink-muted)" }}>Skills</td>
                {compared.map((ev) => (
                  <td key={ev.id} className="py-3 px-4">
                    {ev.requiredSkills.length ? ev.requiredSkills.join(", ") : "Not specified"}
                  </td>
                ))}
              </tr>
              <tr style={{ borderBottom: "1px solid var(--line-subtle)" }}>
                <td className="py-3 px-4 font-medium" style={{ color: "var(--ink-muted)" }}>Eligibility</td>
                {compared.map((ev) => (
                  <td key={ev.id} className="py-3 px-4" style={{ color: "var(--ink-secondary)" }}>
                    {ev.eligibility || "Insufficient information"}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 px-4 font-medium" style={{ color: "var(--ink-muted)" }}>Prizes</td>
                {compared.map((ev) => (
                  <td key={ev.id} className="py-3 px-4" style={{ color: "var(--ink-secondary)" }}>
                    {ev.prizeNote || "Not specified"}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function GroundedAssistantBox() {
  const { session } = useAuth();
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleAsk(e: FormEvent) {
    e.preventDefault();
    if (question.trim().length < 3) return;
    setBusy(true);
    setAnswer(null);

    if (API_BASE && session?.access_token) {
      try {
        const res = await fetch(`${API_BASE}/api/v1/assistant/query`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ question: question.trim() }),
        });
        if (res.ok) {
          const json = (await res.json()) as { answer?: string };
          setAnswer(json.answer ?? "No grounded response returned.");
          setBusy(false);
          return;
        }
      } catch {
        // Fall through to honest offline message
      }
    }

    setAnswer(
      "Sign in with a verified Supabase account to query the live database-grounded assistant (0 Gemini/Tavily calls used)."
    );
    setBusy(false);
  }

  return (
    <div className="er-surface p-5 space-y-3" style={{ backgroundColor: "var(--bg-paper)" }}>
      <h2 className="text-[1.55rem] inline-flex items-center gap-2">
        <MessageSquare size={18} style={{ color: "var(--bg-forest)" }} aria-hidden="true" />
        Grounded opportunity assistant
      </h2>
      <p className="text-[13.5px]" style={{ color: "var(--ink-secondary)" }}>
        Retrieval-only Q&amp;A over real database records (zero Gemini or Tavily API calls).
      </p>
      <form onSubmit={handleAsk} className="flex flex-col gap-2 sm:flex-row">
        <input
          id="grounded-assistant-question"
          name="assistantQuestion"
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about matching React, online, or verified hackathons..."
          className="er-input flex-1"
          aria-label="Ask the grounded opportunity assistant"
        />
        <button type="submit" disabled={busy} className="er-btn-forest shrink-0">
          {busy ? "Checking..." : "Ask"}
        </button>
      </form>
      {answer && (
        <pre
          className="whitespace-pre-wrap text-[13.5px] p-3.5 rounded-sm font-sans"
          style={{ backgroundColor: "var(--bg-sand)", color: "var(--ink-primary)" }}
        >
          {answer}
        </pre>
      )}
    </div>
  );
}
