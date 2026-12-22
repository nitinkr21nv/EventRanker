import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Bookmark, Lock, Plus } from "lucide-react";
import { DashboardShell } from "../components/DashboardShell";
import { EmptyState, ScoreMeter, StatusTag, verificationTone } from "../components/UIPrimitives";
import { useAuth } from "../context/AuthContext";
import { useDemoState } from "../context/DemoStateContext";
import { LiveStudentDashboard } from "../components/student/LiveStudentDashboard";
import {
  INITIAL_ACHIEVEMENTS,
  INITIAL_CERTIFICATES,
  formatLifecycleLabel,
  formatModeLabel,
} from "../data/demoData";
import {
  GroundedAssistantBox,
  OpportunityComparison,
} from "../components/student/ComparisonAndAssistant";

export function StudentDashboard() {
  const { user, session } = useAuth();
  if (user && session?.access_token) {
    return <LiveStudentDashboard />;
  }
  return <DemoStudentDashboard />;
}

function DemoStudentDashboard() {
  const {
    events,
    bookmarks,
    toggleBookmark,
    participations,
    teamPosts,
    addTeamPost,
    toggleJoinTeam,
    notices,
  } = useDemoState();
  const [tab, setTab] = useState("opportunities");

  const [newTeamTitle, setNewTeamTitle] = useState("");
  const [newTeamEventId, setNewTeamEventId] = useState("evt-civic-grid");
  const [newTeamSkills, setNewTeamSkills] = useState("");
  const [newTeamDesc, setNewTeamDesc] = useState("");

  const recommended = events.filter((e) => e.matchScore && e.lifecycle === "registration_open");
  const savedEvents = events.filter((e) => bookmarks.includes(e.id));

  function handleCreateTeam(e: FormEvent) {
    e.preventDefault();
    if (!newTeamTitle.trim()) return;
    addTeamPost({
      eventId: newTeamEventId,
      creatorName: "You (Demo)",
      title: newTeamTitle.trim(),
      lookingFor: newTeamSkills
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      openSlots: 2,
      description: newTeamDesc.trim() || "Looking for teammates to collaborate on this event.",
    });
    setNewTeamTitle("");
    setNewTeamSkills("");
    setNewTeamDesc("");
  }

  return (
    <DashboardShell
      roleLabel="Student workspace"
      title="Your opportunity ledger"
      subtitle="Personalized demo matches, tracked applications, team finder posts, achievements, and private certificate metadata."
      activeTab={tab}
      onTabChange={setTab}
      tabs={[
        { id: "opportunities", label: "Recommended", count: recommended.length },
        { id: "applications", label: "Applications", count: participations.length },
        { id: "bookmarks", label: "Bookmarks", count: savedEvents.length },
        { id: "teams", label: "Team finder", count: teamPosts.length },
        { id: "compare", label: "Compare (up to 3)" },
        { id: "achievements", label: "Achievements", count: INITIAL_ACHIEVEMENTS.length },
        { id: "certificates", label: "Certificates", count: INITIAL_CERTIFICATES.length },
      ]}
      actions={
        <Link to="/discover" className="er-btn-forest text-[13px] py-2 px-3.5">
          Browse events
        </Link>
      }
    >
      {/* Opportunities */}
      {tab === "opportunities" && (
        <div className="space-y-8">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="er-surface p-5">
              <p className="text-[13px]" style={{ color: "var(--ink-muted)" }}>
                Tracked applications
              </p>
              <p className="mt-1 er-display text-[2.4rem] leading-none">{participations.length}</p>
            </div>
            <div className="er-surface p-5">
              <p className="text-[13px]" style={{ color: "var(--ink-muted)" }}>
                Saved bookmarks
              </p>
              <p className="mt-1 er-display text-[2.4rem] leading-none">{savedEvents.length}</p>
            </div>
            <div className="er-surface p-5">
              <p className="text-[13px]" style={{ color: "var(--ink-muted)" }}>
                Retained certificates
              </p>
              <p className="mt-1 er-display text-[2.4rem] leading-none">
                {INITIAL_CERTIFICATES.length}
              </p>
            </div>
          </div>

          <div>
            <h2 className="text-[1.85rem] mb-4">Matched to your profile (demo ranking)</h2>
            {recommended.map((event) => (
              <div key={event.id} className="er-rule-row py-5 grid gap-4 md:grid-cols-12 md:items-center">
                <div className="md:col-span-7">
                  <div className="flex flex-wrap gap-2 mb-1.5">
                    <StatusTag tone={verificationTone(event.verification)}>
                      {event.verification === "verified" ? "Verified (demo)" : "Needs review"}
                    </StatusTag>
                    <StatusTag tone="neutral">{formatModeLabel(event.mode)}</StatusTag>
                  </div>
                  <Link
                    to={`/events/${event.slug}`}
                    className="er-display text-[1.7rem] leading-tight hover:underline"
                    style={{ color: "var(--ink-primary)", textDecoration: "none" }}
                  >
                    {event.title}
                  </Link>
                  <p className="mt-1 text-[13.5px]" style={{ color: "var(--ink-secondary)" }}>
                    {event.matchReason}
                  </p>
                </div>
                <div className="md:col-span-3">
                  <div className="flex justify-between text-[12.5px] mb-1">
                    <span style={{ color: "var(--ink-muted)" }}>Match score</span>
                    <span className="er-mono font-medium">{event.matchScore}%</span>
                  </div>
                  <ScoreMeter value={event.matchScore ?? 0} tone="forest" label="Match score" />
                </div>
                <div className="md:col-span-2 flex md:justify-end">
                  <Link to={`/events/${event.slug}`} className="er-btn-outline text-[13px] py-1.5 px-3">
                    Open
                  </Link>
                </div>
              </div>
            ))}
          </div>

          <GroundedAssistantBox />

          <div>
            <h2 className="text-[1.6rem] mb-3">College notices</h2>
            <div className="space-y-3">
              {notices.map((n) => (
                <div key={n.id} className="er-surface p-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-semibold text-[14.5px]">{n.title}</p>
                    <span className="er-mono text-[12px] shrink-0" style={{ color: "var(--ink-muted)" }}>
                      {n.createdAt}
                    </span>
                  </div>
                  <p className="mt-1 text-[14px]" style={{ color: "var(--ink-secondary)" }}>
                    {n.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Applications */}
      {tab === "applications" && (
        <div>
          <h2 className="text-[1.85rem] mb-4">Applications &amp; participation history</h2>
          {participations.length === 0 ? (
            <EmptyState
              title="No applications yet"
              description="Browse events and track an application to see your history preserved here."
              action={
                <Link to="/discover" className="er-btn-forest">
                  Browse hackathons
                </Link>
              }
            />
          ) : (
            <div className="er-surface er-table-scroll">
              <table className="w-full text-left border-collapse text-[14px]">
                <thead>
                  <tr style={{ backgroundColor: "var(--bg-sand)", borderBottom: "1px solid var(--line-subtle)" }}>
                    <th className="py-3 px-4 font-semibold">Event</th>
                    <th className="py-3 px-4 font-semibold">Lifecycle</th>
                    <th className="py-3 px-4 font-semibold">Team</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">Outcome</th>
                  </tr>
                </thead>
                <tbody>
                  {participations.map((p) => {
                    const ev = events.find((e) => e.id === p.eventId);
                    return (
                      <tr key={p.id} style={{ borderBottom: "1px solid var(--line-subtle)" }}>
                        <td className="py-3.5 px-4 font-medium">
                          {ev ? (
                            <Link
                              to={`/events/${ev.slug}`}
                              className="hover:underline"
                              style={{ color: "var(--ink-primary)" }}
                            >
                              {ev.title}
                            </Link>
                          ) : (
                            p.eventId
                          )}
                        </td>
                        <td className="py-3.5 px-4" style={{ color: "var(--ink-secondary)" }}>
                          {ev ? formatLifecycleLabel(ev.lifecycle) : "—"}
                        </td>
                        <td className="py-3.5 px-4" style={{ color: "var(--ink-secondary)" }}>
                          {p.teamName}
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusTag tone={p.status === "completed" ? "verified" : "neutral"}>
                            {p.status}
                          </StatusTag>
                        </td>
                        <td className="py-3.5 px-4" style={{ color: "var(--ink-secondary)" }}>
                          {p.outcome ?? "In progress"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Bookmarks */}
      {tab === "bookmarks" && (
        <div>
          <h2 className="text-[1.85rem] mb-4">Saved bookmarks</h2>
          {savedEvents.length === 0 ? (
            <EmptyState
              title="No bookmarked events"
              description="Save hackathons from the discovery page to compare deadlines here."
              action={
                <Link to="/discover" className="er-btn-forest">
                  Explore hackathons
                </Link>
              }
            />
          ) : (
            <div>
              {savedEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="er-rule-row py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <Link
                      to={`/events/${ev.slug}`}
                      className="er-display text-[1.65rem] hover:underline"
                      style={{ color: "var(--ink-primary)", textDecoration: "none" }}
                    >
                      {ev.title}
                    </Link>
                    <p className="text-[13.5px]" style={{ color: "var(--ink-secondary)" }}>
                      {ev.location} · Closes {ev.registrationDeadline}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleBookmark(ev.id)}
                    className="er-btn-outline text-[13px] py-1.5 px-3 self-start sm:self-auto"
                  >
                    <Bookmark size={14} fill="currentColor" aria-hidden="true" />
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Team Finder */}
      {tab === "teams" && (
        <div className="space-y-8">
          <form onSubmit={handleCreateTeam} className="er-surface p-5 space-y-4">
            <h2 className="text-[1.6rem] inline-flex items-center gap-2">
              <Plus size={18} aria-hidden="true" />
              Post a team request (demo state)
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="team-title" className="block text-[13px] font-medium mb-1">
                  Title
                </label>
                <input
                  id="team-title"
                  type="text"
                  value={newTeamTitle}
                  onChange={(e) => setNewTeamTitle(e.target.value)}
                  placeholder="Looking for 1 backend developer"
                  className="er-input"
                  required
                />
              </div>
              <div>
                <label htmlFor="team-event" className="block text-[13px] font-medium mb-1">
                  Event
                </label>
                <select
                  id="team-event"
                  value={newTeamEventId}
                  onChange={(e) => setNewTeamEventId(e.target.value)}
                  className="er-input"
                >
                  {events
                    .filter((e) => e.lifecycle === "registration_open")
                    .map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.title}
                      </option>
                    ))}
                </select>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="team-skills" className="block text-[13px] font-medium mb-1">
                  Skills needed (comma-separated)
                </label>
                <input
                  id="team-skills"
                  type="text"
                  value={newTeamSkills}
                  onChange={(e) => setNewTeamSkills(e.target.value)}
                  placeholder="React, Node.js, SQL"
                  className="er-input"
                />
              </div>
              <div>
                <label htmlFor="team-desc" className="block text-[13px] font-medium mb-1">
                  Short note
                </label>
                <input
                  id="team-desc"
                  type="text"
                  value={newTeamDesc}
                  onChange={(e) => setNewTeamDesc(e.target.value)}
                  placeholder="What are you building?"
                  className="er-input"
                />
              </div>
            </div>
            <button type="submit" className="er-btn-forest">
              Publish team post
            </button>
          </form>

          <div>
            {teamPosts.map((post) => {
              const ev = events.find((e) => e.id === post.eventId);
              return (
                <div
                  key={post.id}
                  className="er-rule-row py-5 flex flex-col gap-3 md:flex-row md:items-start md:justify-between"
                >
                  <div>
                    <p className="text-[12.5px]" style={{ color: "var(--ink-muted)" }}>
                      {ev?.title ?? post.eventId} · Posted by {post.creatorName}
                    </p>
                    <h3 className="mt-1 text-[1.6rem] leading-tight">{post.title}</h3>
                    <p className="mt-1.5 text-[14px]" style={{ color: "var(--ink-secondary)" }}>
                      {post.description}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {post.lookingFor.map((skill) => (
                        <span
                          key={skill}
                          className="text-[12px] px-2 py-0.5 rounded-xs"
                          style={{ backgroundColor: "var(--bg-sand)", color: "var(--ink-secondary)" }}
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleJoinTeam(post.id)}
                    className={post.isJoined ? "er-btn-outline shrink-0" : "er-btn-forest shrink-0"}
                  >
                    {post.isJoined ? "Requested" : "Request to join"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Compare up to 3 events */}
      {tab === "compare" && <OpportunityComparison events={events} />}

      {/* Achievements */}
      {tab === "achievements" && (
        <div>
          <h2 className="text-[1.85rem] mb-4">Achievements &amp; milestones (demo)</h2>
          {INITIAL_ACHIEVEMENTS.map((ach) => (
            <div
              key={ach.id}
              className="er-rule-row py-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-semibold text-[15.5px]">{ach.title}</p>
                <p className="text-[13.5px]" style={{ color: "var(--ink-secondary)" }}>
                  {ach.eventTitle}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <StatusTag tone="neutral">{ach.category}</StatusTag>
                <span className="er-mono text-[12.5px]" style={{ color: "var(--ink-muted)" }}>
                  {ach.awardedAt}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Certificates */}
      {tab === "certificates" && (
        <div className="space-y-5">
          <div
            className="p-4 rounded-sm flex items-start gap-3 text-[13.5px]"
            style={{
              backgroundColor: "var(--bg-sand)",
              border: "1px solid var(--line-subtle)",
              color: "var(--ink-secondary)",
            }}
          >
            <Lock size={16} className="mt-0.5 shrink-0" style={{ color: "var(--bg-forest)" }} aria-hidden="true" />
            <span>
              <strong>Private storage verified in Supabase:</strong> bucket{" "}
              <code className="er-mono">certificates</code> is private (
              <code className="er-mono">public = false</code>), max <strong>2 MB</strong>{" "}
              (PDF/PNG/JPEG). Signed URL download will be wired to Express in Phase 5.
            </span>
          </div>

          <div className="er-surface er-table-scroll">
            <table className="w-full text-left border-collapse text-[14px]">
              <thead>
                <tr style={{ backgroundColor: "var(--bg-sand)", borderBottom: "1px solid var(--line-subtle)" }}>
                  <th className="py-3 px-4 font-semibold">Certificate</th>
                  <th className="py-3 px-4 font-semibold">File</th>
                  <th className="py-3 px-4 font-semibold">SHA-256</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {INITIAL_CERTIFICATES.map((cert) => (
                  <tr key={cert.id} style={{ borderBottom: "1px solid var(--line-subtle)" }}>
                    <td className="py-3.5 px-4">
                      <p className="font-medium">{cert.title}</p>
                      <p className="text-[12.5px]" style={{ color: "var(--ink-muted)" }}>
                        {cert.issuer} · Issued {cert.issuedAt}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 er-mono text-[12.5px]">
                      {cert.mimeType.split("/")[1].toUpperCase()} · {cert.sizeKb} KB
                    </td>
                    <td className="py-3.5 px-4 er-mono text-[12px]" style={{ color: "var(--ink-muted)" }}>
                      {cert.checksumPrefix}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusTag tone={cert.status === "verified" ? "verified" : "review"}>
                        {cert.status}
                      </StatusTag>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
