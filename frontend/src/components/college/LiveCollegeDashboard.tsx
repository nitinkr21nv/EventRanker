import { useCallback, useEffect, useState, type FormEvent } from "react";
import { DashboardShell } from "../DashboardShell";
import { EmptyState, StatusTag } from "../UIPrimitives";
import { useAuth } from "../../context/AuthContext";

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "";

interface StudentRow { id: string; email: string; full_name: string; department: string | null; graduation_year: number | null; is_authorized: boolean }
interface NoticeRow { id: string; title: string; body: string; is_pinned: boolean; created_at: string }
interface ApprovalRow { id: string; student_id: string; kind: string; reason: string; status: string; review_note: string | null; created_at: string }

export function LiveCollegeDashboard() {
  const { session, profile } = useAuth();
  const [tab, setTab] = useState("analytics");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [students, setStudents] = useState<StudentRow[]>([]);
  const [notices, setNotices] = useState<NoticeRow[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRow[]>([]);

  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeBody, setNoticeBody] = useState("");
  const [noticePinned, setNoticePinned] = useState(false);

  const token = session?.access_token ?? "";

  const loadAll = useCallback(async () => {
    if (!API_BASE || !token) return;
    setLoading(true);
    setError(null);
    const headers = { Authorization: `Bearer ${token}` };
    try {
      const [rSt, rNt, rAp] = await Promise.all([
        fetch(`${API_BASE}/api/v1/college/students`, { headers }),
        fetch(`${API_BASE}/api/v1/college/notices`, { headers }),
        fetch(`${API_BASE}/api/v1/college/approvals`, { headers }),
      ]);
      if (rSt.ok) setStudents(((await rSt.json()) as { items?: StudentRow[] }).items ?? []);
      if (rNt.ok) setNotices(((await rNt.json()) as { items?: NoticeRow[] }).items ?? []);
      if (rAp.ok) setApprovals(((await rAp.json()) as { items?: ApprovalRow[] }).items ?? []);
    } catch {
      setError("Failed to load live college records.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function toggleAuth(student: StudentRow) {
    const r = await fetch(`${API_BASE}/api/v1/college/students/${encodeURIComponent(student.id)}/authorize`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ is_authorized: !student.is_authorized }),
    });
    if (r.ok) {
      setToast(`Updated authorization for ${student.full_name}.`);
      await loadAll();
    } else setError("Authorization update denied.");
  }

  async function handleNotice(e: FormEvent) {
    e.preventDefault();
    const r = await fetch(`${API_BASE}/api/v1/college/notices`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ title: noticeTitle.trim(), body: noticeBody.trim(), is_pinned: noticePinned }),
    });
    const j = (await r.json()) as { message?: string };
    if (r.ok) {
      setNoticeTitle("");
      setNoticeBody("");
      setNoticePinned(false);
      setToast("Notice published to college feed.");
      await loadAll();
    } else setError(j.message || "Could not create notice.");
  }

  async function decideApproval(id: string, status: "approved" | "rejected") {
    const r = await fetch(`${API_BASE}/api/v1/college/approvals/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status, review_note: `Marked ${status} by college admin.` }),
    });
    if (r.ok) {
      setToast(`Approval marked ${status}.`);
      await loadAll();
    } else setError("Approval decision denied.");
  }

  const authorizedCount = students.filter((s) => s.is_authorized).length;
  const pendingCount = approvals.filter((a) => a.status === "pending").length;

  return (
    <DashboardShell
      roleLabel={`College admin (LIVE · ${profile?.role})`}
      title="Campus participation control"
      subtitle="Connected directly to same-college RLS-scoped PostgreSQL records."
      activeTab={tab}
      onTabChange={setTab}
      tabs={[
        { id: "analytics", label: "Analytics" },
        { id: "students", label: "Students", count: students.length },
        { id: "notices", label: "Notices", count: notices.length },
        { id: "requests", label: "Approvals", count: pendingCount },
      ]}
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
        <p className="text-[14px]" style={{ color: "var(--ink-secondary)" }}>Loading live college data...</p>
      ) : (
        <>
          {tab === "analytics" && (
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="er-surface p-5">
                <p className="text-[13px]" style={{ color: "var(--ink-muted)" }}>Authorized students</p>
                <p className="mt-1 er-display text-[2.5rem] leading-none">{authorizedCount}/{students.length}</p>
              </div>
              <div className="er-surface p-5">
                <p className="text-[13px]" style={{ color: "var(--ink-muted)" }}>Pending approvals</p>
                <p className="mt-1 er-display text-[2.5rem] leading-none">{pendingCount}</p>
              </div>
              <div className="er-surface p-5">
                <p className="text-[13px]" style={{ color: "var(--ink-muted)" }}>Published notices</p>
                <p className="mt-1 er-display text-[2.5rem] leading-none">{notices.length}</p>
              </div>
            </div>
          )}

          {tab === "students" && (
            students.length === 0 ? (
              <EmptyState title="No students in scope" description="Students linked to your college ID will appear here." />
            ) : (
              <div className="er-surface er-table-scroll">
                <table className="w-full text-left border-collapse text-[14px]">
                  <thead>
                    <tr style={{ backgroundColor: "var(--bg-sand)", borderBottom: "1px solid var(--line-subtle)" }}>
                      <th className="py-3 px-4 font-semibold">Student</th>
                      <th className="py-3 px-4 font-semibold">Department</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((s) => (
                      <tr key={s.id} style={{ borderBottom: "1px solid var(--line-subtle)" }}>
                        <td className="py-3 px-4"><p className="font-medium">{s.full_name}</p><p className="text-[12.5px]" style={{ color: "var(--ink-muted)" }}>{s.email}</p></td>
                        <td className="py-3 px-4">{s.department ?? "—"}</td>
                        <td className="py-3 px-4"><StatusTag tone={s.is_authorized ? "verified" : "review"}>{s.is_authorized ? "Authorized" : "Pending"}</StatusTag></td>
                        <td className="py-3 px-4 text-right">
                          <button type="button" onClick={() => void toggleAuth(s)} className="er-btn-outline text-[12.5px] py-1 px-3">
                            {s.is_authorized ? "Revoke" : "Authorize"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}

          {tab === "notices" && (
            <div className="space-y-6">
              <form onSubmit={handleNotice} className="er-surface p-5 space-y-3">
                <h2 className="text-[1.5rem]">Publish college notice</h2>
                <input className="er-input" placeholder="Notice title" value={noticeTitle} onChange={(e) => setNoticeTitle(e.target.value)} required />
                <textarea className="er-input" rows={2} placeholder="Announcement details..." value={noticeBody} onChange={(e) => setNoticeBody(e.target.value)} required />
                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-2 text-[14px]">
                    <input type="checkbox" checked={noticePinned} onChange={(e) => setNoticePinned(e.target.checked)} />
                    Pin notice
                  </label>
                  <button type="submit" className="er-btn-forest">Post notice</button>
                </div>
              </form>
              {notices.map((n) => (
                <div key={n.id} className="er-rule-row py-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-[1.45rem]">{n.title}</h3>
                    {n.is_pinned && <StatusTag tone="forest">Pinned</StatusTag>}
                  </div>
                  <p className="mt-1 text-[14px]" style={{ color: "var(--ink-secondary)" }}>{n.body}</p>
                </div>
              ))}
            </div>
          )}

          {tab === "requests" && (
            approvals.length === 0 ? (
              <EmptyState title="No approval requests" description="Student duty-leave and participation requests will appear here." />
            ) : (
              approvals.map((a) => (
                <div key={a.id} className="er-surface p-5 mb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="er-mono text-[12px]" style={{ color: "var(--ink-muted)" }}>{a.kind.replace(/_/g, " ")}</p>
                      <p className="mt-1 text-[14.5px]">{a.reason}</p>
                    </div>
                    <StatusTag tone={a.status === "approved" ? "verified" : a.status === "rejected" ? "rejected" : "review"}>{a.status}</StatusTag>
                  </div>
                  {a.status === "pending" && (
                    <div className="mt-3 pt-3 flex gap-2" style={{ borderTop: "1px solid var(--line-subtle)" }}>
                      <button type="button" onClick={() => void decideApproval(a.id, "approved")} className="er-btn-forest text-[13px] py-1.5 px-3">Approve</button>
                      <button type="button" onClick={() => void decideApproval(a.id, "rejected")} className="er-btn-outline text-[13px] py-1.5 px-3">Reject</button>
                    </div>
                  )}
                </div>
              ))
            )
          )}
        </>
      )}
    </DashboardShell>
  );
}
