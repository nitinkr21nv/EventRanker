import { useState, type FormEvent } from "react";
import { DashboardShell } from "../components/DashboardShell";
import { ScoreMeter, StatusTag } from "../components/UIPrimitives";
import { useAuth } from "../context/AuthContext";
import { useDemoState } from "../context/DemoStateContext";
import { LiveCollegeDashboard } from "../components/college/LiveCollegeDashboard";

export function CollegeDashboard() {
  const { user, session } = useAuth();
  if (user && session?.access_token) {
    return <LiveCollegeDashboard />;
  }
  return <DemoCollegeDashboard />;
}

function DemoCollegeDashboard() {
  const {
    students,
    toggleStudentAuthorized,
    notices,
    addNotice,
    approvalRequests,
    decideApprovalRequest,
    publishCollegeEvent,
  } = useDemoState();

  const [tab, setTab] = useState("analytics");

  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeBody, setNoticeBody] = useState("");
  const [noticePinned, setNoticePinned] = useState(false);

  const [evTitle, setEvTitle] = useState("");
  const [evSummary, setEvSummary] = useState("");
  const [evMode, setEvMode] = useState<"online" | "offline" | "hybrid">("hybrid");
  const [evLocation, setEvLocation] = useState("");
  const [evDeadline, setEvDeadline] = useState("2027-02-15");
  const [evPublished, setEvPublished] = useState(false);

  const pendingApprovals = approvalRequests.filter((r) => r.status === "pending").length;
  const authorizedCount = students.filter((s) => s.isAuthorized).length;

  function handleNoticeSubmit(e: FormEvent) {
    e.preventDefault();
    if (!noticeTitle.trim() || !noticeBody.trim()) return;
    addNotice(noticeTitle, noticeBody, noticePinned);
    setNoticeTitle("");
    setNoticeBody("");
    setNoticePinned(false);
  }

  function handleEventSubmit(e: FormEvent) {
    e.preventDefault();
    if (!evTitle.trim() || !evSummary.trim()) return;
    publishCollegeEvent({
      title: evTitle,
      summary: evSummary,
      mode: evMode,
      location: evLocation,
      registrationDeadline: evDeadline,
    });
    setEvTitle("");
    setEvSummary("");
    setEvLocation("");
    setEvPublished(true);
  }

  return (
    <DashboardShell
      roleLabel="College admin workspace"
      title="Campus participation control"
      subtitle="Scoped to one college tenant under RLS. Manage authorized students, publish pending hackathons, post notices, and review leave requests."
      activeTab={tab}
      onTabChange={setTab}
      tabs={[
        { id: "analytics", label: "Analytics" },
        { id: "students", label: "Students", count: students.length },
        { id: "publish", label: "Publish event" },
        { id: "notices", label: "Notices", count: notices.length },
        { id: "requests", label: "Leave requests", count: pendingApprovals },
      ]}
    >
      {tab === "analytics" && (
        <div className="space-y-8">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="er-surface p-5">
              <p className="text-[13px]" style={{ color: "var(--ink-muted)" }}>
                Authorized students (demo)
              </p>
              <p className="mt-1 er-display text-[2.5rem] leading-none">
                {authorizedCount}/{students.length}
              </p>
            </div>
            <div className="er-surface p-5">
              <p className="text-[13px]" style={{ color: "var(--ink-muted)" }}>
                Pending approvals
              </p>
              <p className="mt-1 er-display text-[2.5rem] leading-none">{pendingApprovals}</p>
            </div>
            <div className="er-surface p-5">
              <p className="text-[13px]" style={{ color: "var(--ink-muted)" }}>
                Active notices
              </p>
              <p className="mt-1 er-display text-[2.5rem] leading-none">{notices.length}</p>
            </div>
          </div>

          <div className="er-surface p-6 space-y-4">
            <h2 className="text-[1.7rem]">Department participation (demo fixtures)</h2>
            {[
              { dept: "Computer Engineering", count: 3, max: 5 },
              { dept: "Information Technology", count: 2, max: 5 },
              { dept: "Data Science", count: 0, max: 5 },
            ].map((row) => (
              <div key={row.dept} className="space-y-1.5">
                <div className="flex justify-between text-[14px]">
                  <span className="font-medium">{row.dept}</span>
                  <span className="er-mono text-[13px]" style={{ color: "var(--ink-muted)" }}>
                    {row.count} participations
                  </span>
                </div>
                <ScoreMeter value={row.count} max={row.max} tone="forest" label={row.dept} />
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "students" && (
        <div className="er-surface er-table-scroll">
          <table className="w-full text-left border-collapse text-[14px]">
            <thead>
              <tr style={{ backgroundColor: "var(--bg-sand)", borderBottom: "1px solid var(--line-subtle)" }}>
                <th className="py-3 px-4 font-semibold">Student</th>
                <th className="py-3 px-4 font-semibold">Department</th>
                <th className="py-3 px-4 font-semibold">Records</th>
                <th className="py-3 px-4 font-semibold">Authorization</th>
                <th className="py-3 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.id} style={{ borderBottom: "1px solid var(--line-subtle)" }}>
                  <td className="py-3.5 px-4">
                    <p className="font-medium">{s.name}</p>
                    <p className="text-[12.5px]" style={{ color: "var(--ink-muted)" }}>
                      {s.email}
                    </p>
                  </td>
                  <td className="py-3.5 px-4" style={{ color: "var(--ink-secondary)" }}>
                    {s.department} · {s.year}
                  </td>
                  <td className="py-3.5 px-4 er-mono text-[12.5px]">
                    {s.participations} events / {s.certificates} certs
                  </td>
                  <td className="py-3.5 px-4">
                    <StatusTag tone={s.isAuthorized ? "verified" : "review"}>
                      {s.isAuthorized ? "Authorized" : "Pending"}
                    </StatusTag>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => toggleStudentAuthorized(s.id)}
                      className="er-btn-outline text-[12.5px] py-1 px-3"
                    >
                      {s.isAuthorized ? "Revoke" : "Authorize"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "publish" && (
        <form onSubmit={handleEventSubmit} className="er-surface p-6 space-y-4">
          <div>
            <h2 className="text-[1.8rem]">Publish college hackathon</h2>
            <p className="mt-1 text-[14px]" style={{ color: "var(--ink-secondary)" }}>
              Per database security policy, college-submitted events enter as{" "}
              <code className="er-mono">pending</code> until reviewed by a platform admin.
            </p>
          </div>

          <div>
            <label htmlFor="pub-title" className="block text-[13.5px] font-medium mb-1">
              Event title
            </label>
            <input
              id="pub-title"
              type="text"
              value={evTitle}
              onChange={(e) => {
                setEvTitle(e.target.value);
                setEvPublished(false);
              }}
              placeholder="Annual Campus Innovation Sprint"
              className="er-input"
              required
            />
          </div>

          <div>
            <label htmlFor="pub-summary" className="block text-[13.5px] font-medium mb-1">
              Short summary
            </label>
            <textarea
              id="pub-summary"
              rows={3}
              value={evSummary}
              onChange={(e) => setEvSummary(e.target.value)}
              placeholder="Tracks, eligibility, and submission expectations..."
              className="er-input"
              required
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="pub-mode" className="block text-[13.5px] font-medium mb-1">
                Mode
              </label>
              <select
                id="pub-mode"
                value={evMode}
                onChange={(e) => setEvMode(e.target.value as "online" | "offline" | "hybrid")}
                className="er-input"
              >
                <option value="hybrid">Hybrid</option>
                <option value="offline">In-person</option>
                <option value="online">Online</option>
              </select>
            </div>
            <div>
              <label htmlFor="pub-location" className="block text-[13.5px] font-medium mb-1">
                Location
              </label>
              <input
                id="pub-location"
                type="text"
                value={evLocation}
                onChange={(e) => setEvLocation(e.target.value)}
                placeholder="Main Auditorium"
                className="er-input"
              />
            </div>
            <div>
              <label htmlFor="pub-deadline" className="block text-[13.5px] font-medium mb-1">
                Deadline
              </label>
              <input
                id="pub-deadline"
                type="date"
                value={evDeadline}
                onChange={(e) => setEvDeadline(e.target.value)}
                className="er-input"
              />
            </div>
          </div>

          <button type="submit" className="er-btn-forest">
            Submit to verification queue (demo)
          </button>

          {evPublished && (
            <p className="text-[13.5px]" style={{ color: "var(--status-verified)" }}>
              Event added to Admin verification queue as pending (local demo state).
            </p>
          )}
        </form>
      )}

      {tab === "notices" && (
        <div className="space-y-6">
          <form onSubmit={handleNoticeSubmit} className="er-surface p-5 space-y-3.5">
            <h2 className="text-[1.6rem]">Send campus notice</h2>
            <input
              id="demo-notice-title"
              name="noticeTitle"
              type="text"
              value={noticeTitle}
              onChange={(e) => setNoticeTitle(e.target.value)}
              placeholder="Notice headline"
              className="er-input"
              aria-label="Notice headline"
              required
            />
            <textarea
              id="demo-notice-body"
              name="noticeBody"
              rows={2}
              value={noticeBody}
              onChange={(e) => setNoticeBody(e.target.value)}
              placeholder="Announcement details..."
              className="er-input"
              aria-label="Announcement details"
              required
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label htmlFor="demo-notice-pinned" className="inline-flex items-center gap-2 text-[14px] cursor-pointer">
                <input
                  id="demo-notice-pinned"
                  name="noticePinned"
                  type="checkbox"
                  checked={noticePinned}
                  onChange={(e) => setNoticePinned(e.target.checked)}
                />
                Pin notice for students
              </label>
              <button type="submit" className="er-btn-forest">
                Post notice
              </button>
            </div>
          </form>

          <div>
            {notices.map((n) => (
              <div key={n.id} className="er-rule-row py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-[1.45rem]">{n.title}</h3>
                  <div className="flex items-center gap-2">
                    {n.isPinned && <StatusTag tone="forest">Pinned</StatusTag>}
                    <span className="er-mono text-[12px]" style={{ color: "var(--ink-muted)" }}>
                      {n.createdAt}
                    </span>
                  </div>
                </div>
                <p className="mt-1.5 text-[14px]" style={{ color: "var(--ink-secondary)" }}>
                  {n.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "requests" && (
        <div className="space-y-4">
          {approvalRequests.map((req) => (
            <div key={req.id} className="er-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[12.5px]" style={{ color: "var(--ink-muted)" }}>
                    {req.department} · {req.kind.replace(/_/g, " ")}
                  </p>
                  <h3 className="mt-0.5 text-[1.55rem] leading-tight">
                    {req.studentName} — {req.eventTitle}
                  </h3>
                  <p className="mt-1.5 text-[14px]" style={{ color: "var(--ink-secondary)" }}>
                    {req.reason}
                  </p>
                  <p className="mt-1 er-mono text-[12px]" style={{ color: "var(--ink-muted)" }}>
                    {req.dates}
                  </p>
                </div>
                <StatusTag
                  tone={
                    req.status === "approved"
                      ? "verified"
                      : req.status === "rejected"
                        ? "rejected"
                        : "review"
                  }
                >
                  {req.status}
                </StatusTag>
              </div>

              {req.status === "pending" && (
                <div className="mt-4 pt-3 flex flex-wrap gap-2" style={{ borderTop: "1px solid var(--line-subtle)" }}>
                  <button
                    type="button"
                    onClick={() => decideApprovalRequest(req.id, "approved", "Approved in demo")}
                    className="er-btn-forest text-[13px] py-1.5 px-3.5"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => decideApprovalRequest(req.id, "rejected", "Needs more info")}
                    className="er-btn-outline text-[13px] py-1.5 px-3.5"
                  >
                    Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
