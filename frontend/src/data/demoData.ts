export type UserRole = "student" | "college_admin" | "platform_admin";
export type EventLifecycle =
  | "registration_open"
  | "registration_closed"
  | "ongoing"
  | "completed"
  | "archived";
export type VerificationStatus = "pending" | "verified" | "needs_review" | "rejected";
export type EventMode = "online" | "offline" | "hybrid";
export type ParticipationStatus =
  | "applied"
  | "shortlisted"
  | "registered"
  | "submitted"
  | "completed"
  | "withdrawn";
export type RequestStatus = "pending" | "approved" | "rejected";

export interface SourceEvidence {
  id: string;
  platform: string;
  url: string;
  snippet: string;
  trustTier: number;
  discoveredVia: "tavily" | "college_site" | "manual";
}

export interface DemoEvent {
  id: string;
  slug: string;
  title: string;
  organizer: string;
  collegeScope?: string;
  summary: string;
  description: string;
  mode: EventMode;
  location: string;
  registrationDeadline: string;
  startsAt: string;
  endsAt: string;
  teamSizeMin: number;
  teamSizeMax: number;
  eligibility: string;
  prizeNote: string;
  tags: string[];
  requiredSkills: string[];
  lifecycle: EventLifecycle;
  verification: VerificationStatus;
  credibilityScore: number | null;
  credibilityNotes: string[];
  sources: SourceEvidence[];
  isDemo: true;
  matchScore?: number;
  matchReason?: string;
}

export interface DemoParticipation {
  id: string;
  eventId: string;
  status: ParticipationStatus;
  teamName: string;
  roleInTeam: string;
  appliedAt: string;
  outcome?: string;
}

export interface DemoTeamPost {
  id: string;
  eventId: string;
  creatorName: string;
  title: string;
  lookingFor: string[];
  openSlots: number;
  description: string;
  isJoined?: boolean;
}

export interface DemoCertificate {
  id: string;
  eventId: string;
  title: string;
  issuer: string;
  issuedAt: string;
  mimeType: "application/pdf" | "image/png" | "image/jpeg";
  sizeKb: number;
  checksumPrefix: string;
  status: "verified" | "pending";
  storagePath: string;
}

export interface DemoAchievement {
  id: string;
  title: string;
  category: "Finalist" | "Track Winner" | "Milestone" | "Submission";
  eventTitle: string;
  awardedAt: string;
}

export interface DemoStudentRecord {
  id: string;
  name: string;
  email: string;
  department: string;
  year: number;
  isAuthorized: boolean;
  participations: number;
  certificates: number;
}

export interface DemoNotice {
  id: string;
  title: string;
  body: string;
  isPinned: boolean;
  createdAt: string;
  author: string;
}

export interface DemoApprovalRequest {
  id: string;
  studentName: string;
  department: string;
  eventTitle: string;
  kind: "hackathon_participation" | "duty_leave" | "certificate_verification";
  reason: string;
  dates: string;
  status: RequestStatus;
  reviewNote?: string;
}

export interface DemoReviewLog {
  id: string;
  eventId: string;
  eventTitle: string;
  decision: VerificationStatus;
  note: string;
  reviewer: string;
  reviewedAt: string;
}

export interface DemoApiBudget {
  provider: "Tavily" | "Gemini";
  purpose: string;
  dailyUsed: number;
  dailyLimit: number;
  monthlyUsed: number;
  monthlyLimit: number;
  cacheHitRate: number;
  status: "demo-simulated" | "pending_key";
}

export const DEMO_EVENTS: DemoEvent[] = [
  {
    id: "evt-civic-grid",
    slug: "civic-grid-open-2027",
    title: "Civic Grid Open Hackathon",
    organizer: "Example Institute of Technology (Demo)",
    collegeScope: "Example Institute of Technology",
    summary:
      "36-hour civic infrastructure sprint focused on water telemetry, transit scheduling, and accessible public portals.",
    description:
      "Demo fixture illustrating a verified multi-source hackathon listing. Teams design practical software prototypes for urban utilities with open municipal datasets. Final submissions require a working repository, architecture note, and 3-minute walkthrough.",
    mode: "hybrid",
    location: "Pune, Maharashtra",
    registrationDeadline: "2027-01-18",
    startsAt: "2027-01-24",
    endsAt: "2027-01-26",
    teamSizeMin: 2,
    teamSizeMax: 4,
    eligibility: "Undergraduate & postgraduate engineering students (demo fixture)",
    prizeNote: "Demo prize pool placeholder — not a real listing",
    tags: ["Civic Tech", "APIs", "Accessibility"],
    requiredSkills: ["React", "TypeScript", "Node.js", "PostgreSQL"],
    lifecycle: "registration_open",
    verification: "verified",
    credibilityScore: 92,
    credibilityNotes: [
      "Matched official institutional domain and secondary platform listing (demo evidence).",
      "Clear submission deadline, team size rules, and public problem statements present.",
      "Zero payment fees or suspicious off-platform form redirects detected in fixture.",
    ],
    sources: [
      {
        id: "src-1",
        platform: "Official College Website (Demo)",
        url: "https://example.edu/events/civic-grid-open",
        snippet: "Annual 36-hour student build event hosted by the Computer Engineering department.",
        trustTier: 5,
        discoveredVia: "college_site",
      },
      {
        id: "src-2",
        platform: "Devfolio (Demo mirror)",
        url: "https://example.com/devfolio/civic-grid-open",
        snippet: "Canonical URL hash matched institutional schedule with identical dates.",
        trustTier: 4,
        discoveredVia: "tavily",
      },
    ],
    isDemo: true,
    matchScore: 94,
    matchReason: "Matches React, TypeScript, Node.js, and hybrid mode preference.",
  },
  {
    id: "evt-campus-ai",
    slug: "campus-ai-systems-challenge",
    title: "Campus AI Systems Challenge",
    organizer: "National Student Builders Guild (Demo)",
    summary:
      "Build reliable, low-latency AI workflows using structured outputs, caching, and measurable evaluation checks.",
    description:
      "Demo fixture demonstrating a high-match online event with strict API budget constraints. Participants document prompt design, failure modes, and offline fallback behavior alongside working code.",
    mode: "online",
    location: "Remote / Pan-India",
    registrationDeadline: "2027-01-12",
    startsAt: "2027-01-15",
    endsAt: "2027-01-17",
    teamSizeMin: 1,
    teamSizeMax: 3,
    eligibility: "Open to college students with valid institute ID (demo fixture)",
    prizeNote: "Demo mentorship & certificate placeholder",
    tags: ["AI Systems", "Evaluation", "Full-Stack"],
    requiredSkills: ["TypeScript", "Python", "REST APIs", "PostgreSQL"],
    lifecycle: "registration_open",
    verification: "verified",
    credibilityScore: 88,
    credibilityNotes: [
      "Duplicate listings from two platforms merged via canonical fingerprint (demo evidence).",
      "Clear judging rubric and evaluation criteria documented.",
    ],
    sources: [
      {
        id: "src-3",
        platform: "Unstop (Demo mirror)",
        url: "https://example.com/unstop/campus-ai-systems",
        snippet: "Online systems sprint focused on grounded AI engineering and eval harnesses.",
        trustTier: 4,
        discoveredVia: "tavily",
      },
      {
        id: "src-4",
        platform: "Devpost (Demo mirror)",
        url: "https://example.com/devpost/campus-ai-systems",
        snippet: "Cross-listed submission guidelines match start and end timestamps.",
        trustTier: 4,
        discoveredVia: "tavily",
      },
    ],
    isDemo: true,
    matchScore: 89,
    matchReason: "Matches TypeScript, REST APIs, and online mode preference.",
  },
  {
    id: "evt-green-ledger",
    slug: "green-campus-energy-sprint",
    title: "Green Campus Energy Sprint",
    organizer: "Regional Sustainability Lab (Demo)",
    summary:
      "Design dashboards and anomaly alerts for college electricity and solar microgrid telemetry.",
    description:
      "Demo fixture for an in-person hackathon focused on energy visibility, CSV ingestion pipelines, and clean reporting interfaces for campus facility teams.",
    mode: "offline",
    location: "Bengaluru, Karnataka",
    registrationDeadline: "2027-02-02",
    startsAt: "2027-02-08",
    endsAt: "2027-02-09",
    teamSizeMin: 2,
    teamSizeMax: 4,
    eligibility: "Students enrolled in accredited colleges (demo fixture)",
    prizeNote: "Demo lab grant placeholder",
    tags: ["Climate", "Data Viz", "IoT"],
    requiredSkills: ["React", "Tailwind CSS", "SQL", "Data Analysis"],
    lifecycle: "registration_open",
    verification: "needs_review",
    credibilityScore: 61,
    credibilityNotes: [
      "Flagged for human review: prize statement lacks signed organizer page (demo evidence).",
      "Dates confirmed on one source only; secondary corroboration pending.",
    ],
    sources: [
      {
        id: "src-5",
        platform: "Hack2skill (Demo mirror)",
        url: "https://example.com/hack2skill/green-campus-sprint",
        snippet: "Single-source listing awaiting institutional domain confirmation.",
        trustTier: 3,
        discoveredVia: "tavily",
      },
    ],
    isDemo: true,
    matchScore: 76,
    matchReason: "Matches React and SQL; pending verification before promotion.",
  },
  {
    id: "evt-fintech-draft",
    slug: "unverified-crypto-bounty-weekend",
    title: "Quick Bounty Weekend (Review Demo)",
    organizer: "Unverified External Form (Demo)",
    summary:
      "Short weekend listing flagged by credibility checks due to missing organizer domain and fee ambiguity.",
    description:
      "Demo fixture illustrating why EventRanker routes suspicious or incomplete events to the platform admin human review queue instead of publishing them to students.",
    mode: "online",
    location: "Unspecified",
    registrationDeadline: "2027-01-09",
    startsAt: "2027-01-11",
    endsAt: "2027-01-12",
    teamSizeMin: 1,
    teamSizeMax: 5,
    eligibility: "Unspecified — pending moderator check",
    prizeNote: "Unverified claim withheld in demo fixture",
    tags: ["Flagged", "Review Demo"],
    requiredSkills: ["Web"],
    lifecycle: "registration_open",
    verification: "needs_review",
    credibilityScore: 34,
    credibilityNotes: [
      "No official college or established platform domain found (demo evidence).",
      "External registration form lacks organizer contact details.",
      "Held out of verified feeds until human reviewer inspects source.",
    ],
    sources: [
      {
        id: "src-6",
        platform: "Unknown Form Link (Demo)",
        url: "https://example.invalid/bounty-form",
        snippet: "Minimal metadata detected during demo discovery pass.",
        trustTier: 1,
        discoveredVia: "manual",
      },
    ],
    isDemo: true,
  },
  {
    id: "evt-web-craft",
    slug: "accessible-web-buildathon",
    title: "Accessible Web Buildathon",
    organizer: "Open Standards Collective (Demo)",
    summary:
      "Completed buildathon demonstrating retained participation records and issued certificates.",
    description:
      "Demo fixture representing a completed event. Students keep their participation history, submission links, and private certificate metadata after registration closes.",
    mode: "online",
    location: "Remote",
    registrationDeadline: "2026-11-10",
    startsAt: "2026-11-15",
    endsAt: "2026-11-17",
    teamSizeMin: 1,
    teamSizeMax: 3,
    eligibility: "All university students (demo fixture)",
    prizeNote: "Certificates issued (demo fixture)",
    tags: ["Accessibility", "Frontend", "WCAG"],
    requiredSkills: ["React", "HTML", "CSS", "Testing"],
    lifecycle: "completed",
    verification: "verified",
    credibilityScore: 95,
    credibilityNotes: [
      "Full organizer verification and archived judging log recorded (demo evidence).",
    ],
    sources: [
      {
        id: "src-7",
        platform: "Devpost (Demo mirror)",
        url: "https://example.com/devpost/accessible-web",
        snippet: "Archived winners and participation records retained.",
        trustTier: 5,
        discoveredVia: "tavily",
      },
    ],
    isDemo: true,
  },
  {
    id: "evt-autumn-archive",
    slug: "autumn-systems-hackathon-2026",
    title: "Autumn Systems Hackathon",
    organizer: "Example Institute of Technology (Demo)",
    collegeScope: "Example Institute of Technology",
    summary:
      "Archived 2026 institutional hackathon preserved strictly for student history and certificate audit.",
    description:
      "Demo fixture proving that archiving removes events from open discovery while ON DELETE RESTRICT keeps every participation record, achievement, and private certificate intact.",
    mode: "offline",
    location: "Pune, Maharashtra",
    registrationDeadline: "2026-09-20",
    startsAt: "2026-09-28",
    endsAt: "2026-09-30",
    teamSizeMin: 2,
    teamSizeMax: 4,
    eligibility: "Institute students (archived demo fixture)",
    prizeNote: "Archived — records preserved",
    tags: ["Systems", "Backend", "Archived"],
    requiredSkills: ["Node.js", "PostgreSQL", "Linux"],
    lifecycle: "archived",
    verification: "verified",
    credibilityScore: 96,
    credibilityNotes: [
      "Archived institutional event. Records retained read-only under retention policy.",
    ],
    sources: [
      {
        id: "src-8",
        platform: "Official College Website (Demo)",
        url: "https://example.edu/archive/autumn-systems-2026",
        snippet: "Archived event summary retained for student verification.",
        trustTier: 5,
        discoveredVia: "college_site",
      },
    ],
    isDemo: true,
  },
];

export const INITIAL_PARTICIPATIONS: DemoParticipation[] = [
  {
    id: "part-1",
    eventId: "evt-web-craft",
    status: "completed",
    teamName: "FocusLine",
    roleInTeam: "Frontend Lead",
    appliedAt: "2026-11-04",
    outcome: "Finalist (demo fixture)",
  },
  {
    id: "part-2",
    eventId: "evt-autumn-archive",
    status: "completed",
    teamName: "LedgerCore",
    roleInTeam: "Backend Developer",
    appliedAt: "2026-09-12",
    outcome: "Completed — certificate retained",
  },
];

export const INITIAL_TEAM_POSTS: DemoTeamPost[] = [
  {
    id: "team-1",
    eventId: "evt-civic-grid",
    creatorName: "Aarav M. (Demo)",
    title: "Need 1 frontend dev for transit accessibility map",
    lookingFor: ["React", "TypeScript", "Maps"],
    openSlots: 1,
    description:
      "We already have backend API ingestion and database schema sketched out. Looking for someone strong in clean UI.",
  },
  {
    id: "team-2",
    eventId: "evt-campus-ai",
    creatorName: "Riya S. (Demo)",
    title: "Evaluation harness + prompt caching team",
    lookingFor: ["Python", "SQL", "Testing"],
    openSlots: 2,
    description:
      "Building a disciplined eval dashboard with strict token budget guards. Async friendly.",
  },
];

export const INITIAL_CERTIFICATES: DemoCertificate[] = [
  {
    id: "cert-1",
    eventId: "evt-autumn-archive",
    title: "Participation Certificate — Autumn Systems Hackathon",
    issuer: "Example Institute of Technology (Demo)",
    issuedAt: "2026-10-04",
    mimeType: "application/pdf",
    sizeKb: 412,
    checksumPrefix: "a84f92c1e3...7d04",
    status: "verified",
    storagePath: "demo-user/cert-1/autumn-systems.pdf",
  },
  {
    id: "cert-2",
    eventId: "evt-web-craft",
    title: "Finalist Certificate — Accessible Web Buildathon",
    issuer: "Open Standards Collective (Demo)",
    issuedAt: "2026-11-22",
    mimeType: "image/png",
    sizeKb: 684,
    checksumPrefix: "31d07b9a44...9c2e",
    status: "pending",
    storagePath: "demo-user/cert-2/accessible-web.png",
  },
];

export const INITIAL_ACHIEVEMENTS: DemoAchievement[] = [
  {
    id: "ach-1",
    title: "Accessibility Finalist (Demo)",
    category: "Finalist",
    eventTitle: "Accessible Web Buildathon",
    awardedAt: "2026-11-20",
  },
  {
    id: "ach-2",
    title: "Archived Record Preserved",
    category: "Milestone",
    eventTitle: "Autumn Systems Hackathon",
    awardedAt: "2026-10-04",
  },
];

export const INITIAL_STUDENTS: DemoStudentRecord[] = [
  {
    id: "stu-1",
    name: "Ananya Verma (Demo)",
    email: "ananya.demo@example.edu",
    department: "Computer Engineering",
    year: 2027,
    isAuthorized: true,
    participations: 3,
    certificates: 2,
  },
  {
    id: "stu-2",
    name: "Rohan Kulkarni (Demo)",
    email: "rohan.demo@example.edu",
    department: "Information Technology",
    year: 2026,
    isAuthorized: true,
    participations: 2,
    certificates: 1,
  },
  {
    id: "stu-3",
    name: "Meera Nair (Demo)",
    email: "meera.demo@example.edu",
    department: "Data Science",
    year: 2028,
    isAuthorized: false,
    participations: 0,
    certificates: 0,
  },
];

export const INITIAL_NOTICES: DemoNotice[] = [
  {
    id: "not-1",
    title: "Submit duty-leave requests 5 days before offline hackathons",
    body: "All students representing the institute must attach their event verification link inside EventRanker before requesting attendance approval.",
    isPinned: true,
    createdAt: "2026-12-18",
    author: "Department Coordinator (Demo)",
  },
  {
    id: "not-2",
    title: "Certificate uploads capped at 2 MB private PDF/PNG/JPEG",
    body: "Keep scanned certificates clear and under 2 MB. Files remain private and are viewable only via signed links.",
    isPinned: false,
    createdAt: "2026-12-12",
    author: "OJT Cell (Demo)",
  },
];

export const INITIAL_APPROVAL_REQUESTS: DemoApprovalRequest[] = [
  {
    id: "req-1",
    studentName: "Ananya Verma (Demo)",
    department: "Computer Engineering",
    eventTitle: "Civic Grid Open Hackathon",
    kind: "hackathon_participation",
    reason: "Selected for hybrid round; requesting institutional representation approval.",
    dates: "2027-01-24 to 2027-01-26",
    status: "pending",
  },
  {
    id: "req-2",
    studentName: "Rohan Kulkarni (Demo)",
    department: "Information Technology",
    eventTitle: "Accessible Web Buildathon",
    kind: "certificate_verification",
    reason: "Uploaded finalist certificate for department record.",
    dates: "2026-11-15 to 2026-11-17",
    status: "pending",
  },
];

export const INITIAL_API_BUDGETS: DemoApiBudget[] = [
  {
    provider: "Tavily",
    purpose: "Multi-source hackathon discovery (Unstop, Devpost, Devfolio, college sites)",
    dailyUsed: 0,
    dailyLimit: 25,
    monthlyUsed: 0,
    monthlyLimit: 750,
    cacheHitRate: 0,
    status: "pending_key",
  },
  {
    provider: "Gemini",
    purpose: "Structured credibility evidence checks (gemini-2.5-flash)",
    dailyUsed: 0,
    dailyLimit: 50,
    monthlyUsed: 0,
    monthlyLimit: 1000,
    cacheHitRate: 0,
    status: "pending_key",
  },
];

export const INITIAL_PLATFORM_SOURCES = [
  { name: "Unstop", domain: "unstop.com", trustTier: 4, mode: "Planned (Tavily)" },
  { name: "Devpost", domain: "devpost.com", trustTier: 4, mode: "Planned (Tavily)" },
  { name: "Devfolio", domain: "devfolio.co", trustTier: 4, mode: "Planned (Tavily)" },
  { name: "Hack2skill", domain: "hack2skill.com", trustTier: 3, mode: "Planned (Tavily)" },
  { name: "Official College Websites", domain: "*.edu / *.ac.in", trustTier: 5, mode: "Planned (Tavily)" },
];

export function formatLifecycleLabel(status: EventLifecycle): string {
  switch (status) {
    case "registration_open":
      return "Registration open";
    case "registration_closed":
      return "Registration closed";
    case "ongoing":
      return "Ongoing";
    case "completed":
      return "Completed";
    case "archived":
      return "Archived";
  }
}

export function formatVerificationLabel(status: VerificationStatus): string {
  switch (status) {
    case "verified":
      return "Verified";
    case "pending":
      return "Pending review";
    case "needs_review":
      return "Needs review";
    case "rejected":
      return "Rejected";
  }
}

export function formatModeLabel(mode: EventMode): string {
  switch (mode) {
    case "online":
      return "Online";
    case "offline":
      return "In-person";
    case "hybrid":
      return "Hybrid";
  }
}
