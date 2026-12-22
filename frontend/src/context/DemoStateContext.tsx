import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  DEMO_EVENTS,
  INITIAL_APPROVAL_REQUESTS,
  INITIAL_NOTICES,
  INITIAL_PARTICIPATIONS,
  INITIAL_STUDENTS,
  INITIAL_TEAM_POSTS,
  type DemoApprovalRequest,
  type DemoEvent,
  type DemoNotice,
  type DemoParticipation,
  type DemoReviewLog,
  type DemoStudentRecord,
  type DemoTeamPost,
  type EventLifecycle,
  type RequestStatus,
  type UserRole,
  type VerificationStatus,
} from "../data/demoData";

interface DemoSession {
  role: UserRole;
  name: string;
  email: string;
}

interface DemoStateContextValue {
  session: DemoSession | null;
  signInDemo: (role: UserRole, name?: string, email?: string) => void;
  signOutDemo: () => void;

  events: DemoEvent[];
  bookmarks: string[];
  toggleBookmark: (eventId: string) => void;

  participations: DemoParticipation[];
  applyToEvent: (eventId: string, teamName?: string) => void;

  teamPosts: DemoTeamPost[];
  addTeamPost: (post: Omit<DemoTeamPost, "id">) => void;
  toggleJoinTeam: (postId: string) => void;

  students: DemoStudentRecord[];
  toggleStudentAuthorized: (studentId: string) => void;

  notices: DemoNotice[];
  addNotice: (title: string, body: string, isPinned: boolean) => void;

  approvalRequests: DemoApprovalRequest[];
  decideApprovalRequest: (requestId: string, status: RequestStatus, note: string) => void;

  publishCollegeEvent: (input: {
    title: string;
    summary: string;
    mode: "online" | "offline" | "hybrid";
    location: string;
    registrationDeadline: string;
  }) => void;

  reviewLogs: DemoReviewLog[];
  reviewEvent: (eventId: string, decision: VerificationStatus, note: string) => void;
  updateEventLifecycle: (eventId: string, lifecycle: EventLifecycle) => void;
  resetDemoState: () => void;
}

const DemoStateContext = createContext<DemoStateContextValue | null>(null);
const STORAGE_KEY = "eventranker_demo_state_v1";

function loadPersisted<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return (parsed[key] as T) ?? fallback;
  } catch {
    return fallback;
  }
}

export function DemoStateProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<DemoSession | null>(() =>
    loadPersisted<DemoSession | null>("session", null)
  );
  const [events, setEvents] = useState<DemoEvent[]>(() =>
    loadPersisted<DemoEvent[]>("events", DEMO_EVENTS)
  );
  const [bookmarks, setBookmarks] = useState<string[]>(() =>
    loadPersisted<string[]>("bookmarks", ["evt-civic-grid"])
  );
  const [participations, setParticipations] = useState<DemoParticipation[]>(() =>
    loadPersisted<DemoParticipation[]>("participations", INITIAL_PARTICIPATIONS)
  );
  const [teamPosts, setTeamPosts] = useState<DemoTeamPost[]>(() =>
    loadPersisted<DemoTeamPost[]>("teamPosts", INITIAL_TEAM_POSTS)
  );
  const [students, setStudents] = useState<DemoStudentRecord[]>(() =>
    loadPersisted<DemoStudentRecord[]>("students", INITIAL_STUDENTS)
  );
  const [notices, setNotices] = useState<DemoNotice[]>(() =>
    loadPersisted<DemoNotice[]>("notices", INITIAL_NOTICES)
  );
  const [approvalRequests, setApprovalRequests] = useState<DemoApprovalRequest[]>(() =>
    loadPersisted<DemoApprovalRequest[]>("approvalRequests", INITIAL_APPROVAL_REQUESTS)
  );
  const [reviewLogs, setReviewLogs] = useState<DemoReviewLog[]>(() =>
    loadPersisted<DemoReviewLog[]>("reviewLogs", [])
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          session,
          events,
          bookmarks,
          participations,
          teamPosts,
          students,
          notices,
          approvalRequests,
          reviewLogs,
        })
      );
    } catch {
      // Ignore storage quota or private-mode failures.
    }
  }, [
    session,
    events,
    bookmarks,
    participations,
    teamPosts,
    students,
    notices,
    approvalRequests,
    reviewLogs,
  ]);

  function signInDemo(role: UserRole, name?: string, email?: string) {
    const defaults: Record<UserRole, { name: string; email: string }> = {
      student: { name: "Ananya Verma (Demo)", email: "student.demo@example.edu" },
      college_admin: { name: "Dr. Kulkarni (Demo)", email: "coordinator.demo@example.edu" },
      platform_admin: { name: "Platform Moderator (Demo)", email: "admin.demo@example.org" },
    };
    setSession({
      role,
      name: name?.trim() || defaults[role].name,
      email: email?.trim() || defaults[role].email,
    });
  }

  function signOutDemo() {
    setSession(null);
  }

  function toggleBookmark(eventId: string) {
    setBookmarks((prev) =>
      prev.includes(eventId) ? prev.filter((id) => id !== eventId) : [...prev, eventId]
    );
  }

  function applyToEvent(eventId: string, teamName = "Solo / TBD") {
    setParticipations((prev) => {
      if (prev.some((p) => p.eventId === eventId)) return prev;
      return [
        {
          id: `part-${Date.now()}`,
          eventId,
          status: "applied",
          teamName: teamName.trim() || "Solo / TBD",
          roleInTeam: "Applicant",
          appliedAt: new Date().toISOString().slice(0, 10),
        },
        ...prev,
      ];
    });
  }

  function addTeamPost(post: Omit<DemoTeamPost, "id">) {
    setTeamPosts((prev) => [{ ...post, id: `team-${Date.now()}` }, ...prev]);
  }

  function toggleJoinTeam(postId: string) {
    setTeamPosts((prev) =>
      prev.map((post) =>
        post.id === postId ? { ...post, isJoined: !post.isJoined } : post
      )
    );
  }

  function toggleStudentAuthorized(studentId: string) {
    setStudents((prev) =>
      prev.map((s) => (s.id === studentId ? { ...s, isAuthorized: !s.isAuthorized } : s))
    );
  }

  function addNotice(title: string, body: string, isPinned: boolean) {
    setNotices((prev) => [
      {
        id: `not-${Date.now()}`,
        title: title.trim(),
        body: body.trim(),
        isPinned,
        createdAt: new Date().toISOString().slice(0, 10),
        author: session?.name ?? "College Admin (Demo)",
      },
      ...prev,
    ]);
  }

  function decideApprovalRequest(requestId: string, status: RequestStatus, note: string) {
    setApprovalRequests((prev) =>
      prev.map((req) =>
        req.id === requestId ? { ...req, status, reviewNote: note.trim() } : req
      )
    );
  }

  function publishCollegeEvent(input: {
    title: string;
    summary: string;
    mode: "online" | "offline" | "hybrid";
    location: string;
    registrationDeadline: string;
  }) {
    const slug = input.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const next: DemoEvent = {
      id: `evt-college-${Date.now()}`,
      slug: slug || `college-event-${Date.now()}`,
      title: input.title.trim(),
      organizer: "Example Institute of Technology (Demo)",
      collegeScope: "Example Institute of Technology",
      summary: input.summary.trim(),
      description:
        "Submitted through the College Dashboard demo preview. New college events enter as Pending review until verified by a platform moderator.",
      mode: input.mode,
      location: input.location.trim() || "Campus",
      registrationDeadline: input.registrationDeadline || "2027-02-20",
      startsAt: input.registrationDeadline || "2027-02-25",
      endsAt: input.registrationDeadline || "2027-02-27",
      teamSizeMin: 1,
      teamSizeMax: 4,
      eligibility: "Registered college students (demo fixture)",
      prizeNote: "Pending moderator verification",
      tags: ["College Hosted", "Pending Review"],
      requiredSkills: ["General"],
      lifecycle: "registration_open",
      verification: "pending",
      credibilityScore: null,
      credibilityNotes: [
        "Submitted via college workflow; held in pending state per security policy.",
      ],
      sources: [
        {
          id: `src-col-${Date.now()}`,
          platform: "College Admin Submission (Demo)",
          url: "https://example.edu/events/submitted",
          snippet: input.summary.trim(),
          trustTier: 5,
          discoveredVia: "manual",
        },
      ],
      isDemo: true,
    };
    setEvents((prev) => [next, ...prev]);
  }

  function reviewEvent(eventId: string, decision: VerificationStatus, note: string) {
    const target = events.find((e) => e.id === eventId);
    if (!target) return;
    setEvents((prev) =>
      prev.map((e) =>
        e.id === eventId
          ? {
              ...e,
              verification: decision,
              credibilityScore:
                decision === "verified"
                  ? Math.max(e.credibilityScore ?? 85, 85)
                  : decision === "rejected"
                    ? Math.min(e.credibilityScore ?? 25, 35)
                    : e.credibilityScore,
            }
          : e
      )
    );
    setReviewLogs((prev) => [
      {
        id: `rev-${Date.now()}`,
        eventId,
        eventTitle: target.title,
        decision,
        note: note.trim() || "Reviewed in local demo moderation queue.",
        reviewer: session?.name ?? "Platform Moderator (Demo)",
        reviewedAt: new Date().toISOString().slice(0, 16).replace("T", " "),
      },
      ...prev,
    ]);
  }

  function updateEventLifecycle(eventId: string, lifecycle: EventLifecycle) {
    setEvents((prev) => prev.map((e) => (e.id === eventId ? { ...e, lifecycle } : e)));
  }

  function resetDemoState() {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors.
    }
    setEvents(DEMO_EVENTS);
    setBookmarks(["evt-civic-grid"]);
    setParticipations(INITIAL_PARTICIPATIONS);
    setTeamPosts(INITIAL_TEAM_POSTS);
    setStudents(INITIAL_STUDENTS);
    setNotices(INITIAL_NOTICES);
    setApprovalRequests(INITIAL_APPROVAL_REQUESTS);
    setReviewLogs([]);
  }

  const value = useMemo<DemoStateContextValue>(
    () => ({
      session,
      signInDemo,
      signOutDemo,
      events,
      bookmarks,
      toggleBookmark,
      participations,
      applyToEvent,
      teamPosts,
      addTeamPost,
      toggleJoinTeam,
      students,
      toggleStudentAuthorized,
      notices,
      addNotice,
      approvalRequests,
      decideApprovalRequest,
      publishCollegeEvent,
      reviewLogs,
      reviewEvent,
      updateEventLifecycle,
      resetDemoState,
    }),
    [
      session,
      events,
      bookmarks,
      participations,
      teamPosts,
      students,
      notices,
      approvalRequests,
      reviewLogs,
    ]
  );

  return <DemoStateContext.Provider value={value}>{children}</DemoStateContext.Provider>;
}

export function useDemoState() {
  const ctx = useContext(DemoStateContext);
  if (!ctx) throw new Error("useDemoState must be used inside DemoStateProvider");
  return ctx;
}
