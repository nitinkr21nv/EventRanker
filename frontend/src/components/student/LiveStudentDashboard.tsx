import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Bookmark, ExternalLink, Lock, Plus, Upload } from "lucide-react";
import { DashboardShell } from "../DashboardShell";
import { EmptyState, ScoreMeter, StatusTag, verificationTone } from "../UIPrimitives";
import { GroundedAssistantBox } from "./ComparisonAndAssistant";
import { useAuth } from "../../context/AuthContext";
import { formatVerificationLabel, type VerificationStatus } from "../../data/demoData";

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "";
const MAX_CERT_BYTES = 2 * 1024 * 1024;

interface RankedItem {
  eventId: string;
  slug: string;
  title: string;
  organizer: string;
  mode: string;
  location: string | null;
  registrationDeadline: string | null;
  verificationStatus: VerificationStatus;
  credibilityScore: number | null;
  matchScore: number;
  matchingSkills: string[];
  missingSkills: string[];
  eligibility: { status: string; reasons: string[] };
  reasons: string[];
}

interface BookmarkRow { event_id: string; created_at: string }
interface ParticipationRow { id: string; event_id: string; status: string; team_name: string | null; outcome: string | null; applied_at: string }
interface TeamRow { id: string; event_id: string; title: string; description: string; looking_for_skills: string[]; open_slots: number }
interface AchievementRow { id: string; title: string; category: string; description: string | null; awarded_at: string }
interface NoticeRow { id: string; title: string; body: string; is_pinned: boolean; created_at: string }
interface ApprovalRow { id: string; kind: string; reason: string; status: string; review_note: string | null; created_at: string }
interface CertRow { id: string; title: string; issuer_name: string; mime_type: string; byte_size: number; sha256_checksum: string; issued_at: string | null; verified_at: string | null }

async function sha256FileHex(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function LiveStudentDashboard() {
  const { session, profile } = useAuth();
  const [tab, setTab] = useState("opportunities");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [recs, setRecs] = useState<RankedItem[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkRow[]>([]);
  const [participations, setParticipations] = useState<ParticipationRow[]>([]);
  const [teams, setTeams] = useState<TeamRow[]>([]);
  const [achievements, setAchievements] = useState<AchievementRow[]>([]);
  const [notices, setNotices] = useState<NoticeRow[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRow[]>([]);
  const [certs, setCerts] = useState<CertRow[]>([]);

  // Forms
  const [teamTitle, setTeamTitle] = useState("");
  const [teamEventId, setTeamEventId] = useState("");
  const [teamSkills, setTeamSkills] = useState("");
  const [approvalReason, setApprovalReason] = useState("");
  const [approvalKind, setApprovalKind] = useState<"hackathon_participation" | "duty_leave" | "certificate_verification">("duty_leave");
  const [certTitle, setCertTitle] = useState("");
  const [certIssuer, setCertIssuer] = useState("");
  const [certFile, setCertFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const token = session?.access_token ?? "";

  const loadAll = useCallback(async () => {
    if (!API_BASE || !token) return;
    setLoading(true);
    setError(null);
    const headers = { Authorization: `Bearer ${token}` };
    try {
      const [rRec, rBm, rPt, rTm, rAc, rNt, rAp, rCt] = await Promise.all([
        fetch(`${API_BASE}/api/v1/recommendations`, { headers }),
        fetch(`${API_BASE}/api/v1/student/bookmarks`, { headers }),
        fetch(`${API_BASE}/api/v1/student/participations`, { headers }),
        fetch(`${API_BASE}/api/v1/teams`, { headers }),
        fetch(`${API_BASE}/api/v1/student/achievements`, { headers }),
        fetch(`${API_BASE}/api/v1/college/notices`, { headers }),
        fetch(`${API_BASE}/api/v1/student/approvals`, { headers }),
        fetch(`${API_BASE}/api/v1/student/certificates`, { headers }),
      ]);
      if (rRec.ok) setRecs(((await rRec.json()) as { items?: RankedItem[] }).items ?? []);
      if (rBm.ok) setBookmarks(((await rBm.json()) as { items?: BookmarkRow[] }).items ?? []);
      if (rPt.ok) setParticipations(((await rPt.json()) as { items?: ParticipationRow[] }).items ?? []);
      if (rTm.ok) setTeams(((await rTm.json()) as { items?: TeamRow[] }).items ?? []);
      if (rAc.ok) setAchievements(((await rAc.json()) as { items?: AchievementRow[] }).items ?? []);
      if (rNt.ok) setNotices(((await rNt.json()) as { items?: NoticeRow[] }).items ?? []);
      if (rAp.ok) setApprovals(((await rAp.json()) as { items?: ApprovalRow[] }).items ?? []);
      if (rCt.ok) setCerts(((await rCt.json()) as { items?: CertRow[] }).items ?? []);
    } catch {
      setError("Could not reach the EventRanker backend. Please retry.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function removeBookmark(eventId: string) {
    const r = await fetch(`${API_BASE}/api/v1/student/bookmarks/${encodeURIComponent(eventId)}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (r.ok) {
      setToast("Bookmark removed.");
      await loadAll();
    } else setError("Failed to remove bookmark.");
  }

  async function createBookmark(eventId: string) {
    const r = await fetch(`${API_BASE}/api/v1/student/bookmarks`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ event_id: eventId }),
    });
    if (r.ok) {
      setToast("Event bookmarked in PostgreSQL.");
      await loadAll();
    } else setError("Failed to bookmark event.");
  }

  async function trackParticipation(eventId: string) {
    const r = await fetch(`${API_BASE}/api/v1/student/participations`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ event_id: eventId, team_name: "Solo / TBD" }),
    });
    if (r.ok) {
      setToast("Application tracked in PostgreSQL.");
      await loadAll();
    } else setError("Could not create application (may already exist).");
  }

  async function handleCreateTeam(e: FormEvent) {
    e.preventDefault();
    if (!teamEventId || !teamTitle.trim()) return;
    const r = await fetch(`${API_BASE}/api/v1/teams`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        event_id: teamEventId,
        title: teamTitle.trim(),
        looking_for_skills: teamSkills.split(",").map((s) => s.trim()).filter(Boolean),
        open_slots: 2,
      }),
    });
    if (r.ok) {
      setTeamTitle("");
      setTeamSkills("");
      setToast("Team post published.");
      await loadAll();
    } else setError("Could not create team post.");
  }

  async function handleJoinTeam(teamId: string) {
    const r = await fetch(`${API_BASE}/api/v1/teams/${encodeURIComponent(teamId)}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ role_label: "Member" }),
    });
    if (r.ok) setToast("Join request saved.");
    else setError("Could not join team.");
  }

  async function handleCreateApproval(e: FormEvent) {
    e.preventDefault();
    const r = await fetch(`${API_BASE}/api/v1/student/approvals`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ kind: approvalKind, reason: approvalReason.trim() }),
    });
    const j = (await r.json()) as { message?: string };
    if (r.ok) {
      setApprovalReason("");
      setToast("Approval request submitted as pending.");
      await loadAll();
    } else setError(j.message || "Could not submit approval request.");
  }

  async function handleCertUpload(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setToast(null);
    if (!certFile || !certTitle.trim() || !certIssuer.trim()) {
      setError("Select a file and fill title and issuer.");
      return;
    }
    if (certFile.size > MAX_CERT_BYTES) {
      setError("Certificate must be 2 MB or smaller.");
      return;
    }
    if (!["application/pdf", "image/png", "image/jpeg"].includes(certFile.type)) {
      setError("Only PDF, PNG, or JPEG files are allowed.");
      return;
    }

    setUploading(true);
    try {
      const signRes = await fetch(`${API_BASE}/api/v1/student/certificates/upload-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          filename: certFile.name,
          mime_type: certFile.type,
          byte_size: certFile.size,
        }),
      });
      if (!signRes.ok) throw new Error("Failed to obtain upload URL.");
      const signJson = (await signRes.json()) as {
        certificate_id: string;
        storage_path: string;
        signedUploadUrl: string;
      };

      const putRes = await fetch(signJson.signedUploadUrl, {
        method: "PUT",
        headers: { "Content-Type": certFile.type },
        body: certFile,
      });
      if (!putRes.ok) throw new Error("File upload to private storage failed.");

      const checksum = await sha256FileHex(certFile);
      const metaRes = await fetch(`${API_BASE}/api/v1/student/certificates`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          certificate_id: signJson.certificate_id,
          title: certTitle.trim(),
          issuer_name: certIssuer.trim(),
          storage_path: signJson.storage_path,
          mime_type: certFile.type,
          byte_size: certFile.size,
          sha256_checksum: checksum,
        }),
      });
      if (!metaRes.ok) throw new Error("Could not save certificate metadata.");

      setCertTitle("");
      setCertIssuer("");
      setCertFile(null);
      setToast("Certificate uploaded privately (2 MB max, SHA-256 recorded).");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function openSignedCert(certId: string) {
    const r = await fetch(
      `${API_BASE}/api/v1/student/certificates/${encodeURIComponent(certId)}/signed-url`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!r.ok) {
      setError("Could not generate signed URL.");
      return;
    }
    const j = (await r.json()) as { signedUrl?: string };
    if (j.signedUrl) window.open(j.signedUrl, "_blank", "noopener,noreferrer");
  }

  return (
    <DashboardShell
      roleLabel={`Student workspace (LIVE · ${profile?.full_name || "Authenticated"})`}
      title="Your opportunity ledger"
      subtitle="Connected directly to live PostgreSQL records under Row-Level Security (zero demo fallback for authenticated users)."
      activeTab={tab}
      onTabChange={setTab}
      tabs={[
        { id: "opportunities", label: "Recommended", count: recs.length },
        { id: "applications", label: "Applications", count: participations.length },
        { id: "bookmarks", label: "Bookmarks", count: bookmarks.length },
        { id: "teams", label: "Team finder", count: teams.length },
        { id: "approvals", label: "Approvals", count: approvals.length },
        { id: "achievements", label: "Achievements", count: achievements.length },
        { id: "certificates", label: "Certificates", count: certs.length },
      ]}
      actions={
        <Link to="/discover" className="er-btn-forest text-[13px] py-2 px-3.5">
          Browse events
        </Link>
      }
    >
      {error && (
        <div role="alert" className="mb-4 p-3 rounded-sm text-[13.5px]" style={{ backgroundColor: "var(--status-rejected-bg)", color: "var(--status-rejected)" }}>
          {error}
        </div>
      )}
      {toast && (
        <div className="mb-4 p-3 rounded-sm text-[13.5px]" style={{ backgroundColor: "var(--status-verified-bg)", color: "var(--status-verified)" }}>
          {toast}
        </div>
      )}

      {loading ? (
        <p className="text-[14px]" style={{ color: "var(--ink-secondary)" }}>Loading live records from Supabase...</p>
      ) : (
        <>
          {tab === "opportunities" && (
            <div className="space-y-8">
              {recs.length === 0 ? (
                <EmptyState
                  title="No verified live opportunities yet"
                  description="Approved hackathons will appear here ranked by your profile skills, interests, and eligibility."
                />
              ) : (
                recs.map((ev) => (
                  <div key={ev.eventId} className="er-rule-row py-5 grid gap-4 md:grid-cols-12 md:items-center">
                    <div className="md:col-span-7">
                      <div className="flex flex-wrap gap-2 mb-1.5">
                        <StatusTag tone={verificationTone(ev.verificationStatus)}>
                          {formatVerificationLabel(ev.verificationStatus)}
                        </StatusTag>
                        <StatusTag tone="neutral">{ev.eligibility.status}</StatusTag>
                      </div>
                      <Link to={`/events/${ev.slug}`} className="er-display text-[1.7rem] leading-tight hover:underline" style={{ color: "var(--ink-primary)", textDecoration: "none" }}>
                        {ev.title}
                      </Link>
                      <p className="mt-1 text-[13.5px]" style={{ color: "var(--ink-secondary)" }}>
                        {ev.reasons.join(" · ")}
                      </p>
                    </div>
                    <div className="md:col-span-3">
                      <div className="flex justify-between text-[12.5px] mb-1">
                        <span style={{ color: "var(--ink-muted)" }}>EventRank Score</span>
                        <span className="er-mono font-medium">{ev.matchScore}%</span>
                      </div>
                      <ScoreMeter value={ev.matchScore} tone="forest" label="EventRank score" />
                    </div>
                    <div className="md:col-span-2 flex flex-col gap-1.5">
                      <button type="button" onClick={() => void trackParticipation(ev.eventId)} className="er-btn-forest py-1.5 px-3 text-[12.5px]">Apply</button>
                      <button type="button" onClick={() => void createBookmark(ev.eventId)} className="er-btn-outline py-1.5 px-3 text-[12.5px]">Save</button>
                    </div>
                  </div>
                ))
              )}

              <GroundedAssistantBox />

              <div>
                <h2 className="text-[1.6rem] mb-3">College notices</h2>
                {notices.length === 0 ? (
                  <p className="text-[14px]" style={{ color: "var(--ink-secondary)" }}>No college notices available for your account.</p>
                ) : (
                  notices.map((n) => (
                    <div key={n.id} className="er-surface p-4 mb-2.5">
                      <p className="font-semibold text-[14.5px]">{n.title}</p>
                      <p className="mt-1 text-[14px]" style={{ color: "var(--ink-secondary)" }}>{n.body}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === "applications" && (
            participations.length === 0 ? (
              <EmptyState title="No applications tracked" description="Apply to a verified event to track your history permanently." />
            ) : (
              <div className="er-surface er-table-scroll">
                <table className="w-full text-left border-collapse text-[14px]">
                  <thead>
                    <tr style={{ backgroundColor: "var(--bg-sand)", borderBottom: "1px solid var(--line-subtle)" }}>
                      <th className="py-3 px-4 font-semibold">Event ID</th>
                      <th className="py-3 px-4 font-semibold">Team</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold">Applied</th>
                    </tr>
                  </thead>
                  <tbody>
                    {participations.map((p) => (
                      <tr key={p.id} style={{ borderBottom: "1px solid var(--line-subtle)" }}>
                        <td className="py-3 px-4 er-mono text-[12.5px]">{p.event_id}</td>
                        <td className="py-3 px-4">{p.team_name ?? "Solo"}</td>
                        <td className="py-3 px-4"><StatusTag tone="neutral">{p.status}</StatusTag></td>
                        <td className="py-3 px-4 er-mono text-[12.5px]">{p.applied_at.slice(0, 10)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}

          {tab === "bookmarks" && (
            bookmarks.length === 0 ? (
              <EmptyState title="No saved bookmarks" description="Save verified events to compare deadlines here." />
            ) : (
              bookmarks.map((b) => (
                <div key={b.event_id} className="er-rule-row py-4 flex items-center justify-between gap-3">
                  <span className="er-mono text-[13px]">{b.event_id}</span>
                  <button type="button" onClick={() => void removeBookmark(b.event_id)} className="er-btn-outline text-[13px] py-1.5 px-3">
                    <Bookmark size={14} fill="currentColor" aria-hidden="true" />
                    Remove
                  </button>
                </div>
              ))
            )
          )}

          {tab === "teams" && (
            <div className="space-y-6">
              <form onSubmit={handleCreateTeam} className="er-surface p-5 space-y-3">
                <h2 className="text-[1.5rem] inline-flex items-center gap-2"><Plus size={17} aria-hidden="true" />Create team post</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input className="er-input" placeholder="Post title" value={teamTitle} onChange={(e) => setTeamTitle(e.target.value)} required />
                  <input className="er-input" placeholder="Event UUID" value={teamEventId} onChange={(e) => setTeamEventId(e.target.value)} required />
                </div>
                <input className="er-input" placeholder="Skills needed (comma-separated)" value={teamSkills} onChange={(e) => setTeamSkills(e.target.value)} />
                <button type="submit" className="er-btn-forest">Publish post</button>
              </form>
              {teams.length === 0 ? (
                <EmptyState title="No team posts yet" description="Post a request above when collaborating on a live verified event." />
              ) : (
                teams.map((t) => (
                  <div key={t.id} className="er-rule-row py-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-[15px]">{t.title}</p>
                      <p className="text-[13.5px]" style={{ color: "var(--ink-secondary)" }}>{t.looking_for_skills.join(", ") || "Open skills"}</p>
                    </div>
                    <button type="button" onClick={() => void handleJoinTeam(t.id)} className="er-btn-outline text-[13px] py-1.5 px-3">Request to join</button>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "approvals" && (
            <div className="space-y-6">
              <form onSubmit={handleCreateApproval} className="er-surface p-5 space-y-3">
                <h2 className="text-[1.5rem]">Submit approval / leave request</h2>
                <select className="er-input" value={approvalKind} onChange={(e) => setApprovalKind(e.target.value as typeof approvalKind)}>
                  <option value="duty_leave">Duty leave</option>
                  <option value="hackathon_participation">Hackathon participation</option>
                  <option value="certificate_verification">Certificate verification</option>
                </select>
                <textarea className="er-input" rows={2} placeholder="Reason (minimum 5 characters)..." value={approvalReason} onChange={(e) => setApprovalReason(e.target.value)} required />
                <button type="submit" className="er-btn-forest">Submit request</button>
              </form>
              {approvals.length === 0 ? (
                <EmptyState title="No approval requests" description="Submitted requests stay tracked here with college review decisions." />
              ) : (
                approvals.map((a) => (
                  <div key={a.id} className="er-rule-row py-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-medium">{a.kind.replace(/_/g, " ")}</p>
                      <p className="text-[13.5px]" style={{ color: "var(--ink-secondary)" }}>{a.reason}</p>
                    </div>
                    <StatusTag tone={a.status === "approved" ? "verified" : a.status === "rejected" ? "rejected" : "review"}>{a.status}</StatusTag>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "achievements" && (
            achievements.length === 0 ? (
              <EmptyState title="No achievements recorded" description="Verified wins and milestones will appear here." />
            ) : (
              achievements.map((a) => (
                <div key={a.id} className="er-rule-row py-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold">{a.title}</p>
                    <p className="text-[13.5px]" style={{ color: "var(--ink-secondary)" }}>{a.description}</p>
                  </div>
                  <StatusTag tone="neutral">{a.category}</StatusTag>
                </div>
              ))
            )
          )}

          {tab === "certificates" && (
            <div className="space-y-6">
              <div className="p-4 rounded-sm flex items-start gap-2.5 text-[13.5px]" style={{ backgroundColor: "var(--bg-sand)", color: "var(--ink-secondary)" }}>
                <Lock size={16} className="mt-0.5 shrink-0" style={{ color: "var(--bg-forest)" }} aria-hidden="true" />
                <span>Private Supabase bucket <code className="er-mono">certificates</code> — max <strong>2 MB</strong> (PDF/PNG/JPEG), SHA-256 checksum, temporary 120s signed download URLs.</span>
              </div>
              <form onSubmit={handleCertUpload} className="er-surface p-5 space-y-3">
                <h2 className="text-[1.5rem] inline-flex items-center gap-2"><Upload size={17} aria-hidden="true" />Upload private certificate</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input className="er-input" placeholder="Certificate title" value={certTitle} onChange={(e) => setCertTitle(e.target.value)} required />
                  <input className="er-input" placeholder="Issuer name" value={certIssuer} onChange={(e) => setCertIssuer(e.target.value)} required />
                </div>
                <input type="file" accept="application/pdf,image/png,image/jpeg" onChange={(e) => setCertFile(e.target.files?.[0] ?? null)} className="er-input" required />
                <button type="submit" disabled={uploading} className="er-btn-forest">{uploading ? "Uploading..." : "Upload securely"}</button>
              </form>
              {certs.length === 0 ? (
                <EmptyState title="No certificates uploaded" description="Upload a PDF, PNG, or JPEG under 2 MB to store it privately." />
              ) : (
                certs.map((c) => (
                  <div key={c.id} className="er-rule-row py-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold">{c.title}</p>
                      <p className="text-[12.5px] er-mono" style={{ color: "var(--ink-muted)" }}>
                        {c.issuer_name} · {Math.round(c.byte_size / 1024)} KB · {c.sha256_checksum.slice(0, 12)}...
                      </p>
                    </div>
                    <button type="button" onClick={() => void openSignedCert(c.id)} className="er-btn-outline text-[13px] py-1.5 px-3 inline-flex items-center gap-1.5">
                      Signed view <ExternalLink size={13} aria-hidden="true" />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}
    </DashboardShell>
  );
}
