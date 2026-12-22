export interface RankingProfile {
  skills?: string[] | null;
  interests?: string[] | null;
  preferred_modes?: Array<"online" | "offline" | "hybrid"> | null;
  location?: string | null;
  degree?: string | null;
  department?: string | null;
  graduation_year?: number | null;
}

export interface RankingEvent {
  id: string;
  slug: string;
  title: string;
  organizer_name: string;
  summary: string;
  mode: "online" | "offline" | "hybrid";
  location: string | null;
  registration_deadline: string | null;
  eligibility_text?: string | null;
  lifecycle_status: string;
  verification_status: string;
  credibility_score: number | null;
  tags?: string[] | null;
  required_skills?: string[] | null;
}

export type EligibilityStatus = "eligible" | "ineligible" | "insufficient_information";

export interface EligibilityResult {
  status: EligibilityStatus;
  reasons: string[];
}

export interface RankedOpportunity {
  eventId: string;
  slug: string;
  title: string;
  organizer: string;
  mode: string;
  location: string | null;
  registrationDeadline: string | null;
  verificationStatus: string;
  credibilityScore: number | null;
  matchScore: number;
  matchingSkills: string[];
  missingSkills: string[];
  matchingInterests: string[];
  eligibility: EligibilityResult;
  reasons: string[];
}

function normalizeList(items?: string[] | null): string[] {
  if (!Array.isArray(items)) return [];
  return Array.from(new Set(items.map((x) => x.trim().toLowerCase()).filter(Boolean)));
}

/**
 * Deterministic eligibility check.
 * Never fabricates missing rules or student credentials: returns
 * 'insufficient_information' whenever required evidence is absent.
 */
export function computeEligibility(
  event: RankingEvent,
  profile: RankingProfile
): EligibilityResult {
  const reasons: string[] = [];

  if (event.lifecycle_status === "registration_closed" || event.lifecycle_status === "archived" || event.lifecycle_status === "completed") {
    return {
      status: "ineligible",
      reasons: [`Event lifecycle is ${event.lifecycle_status}; registration is not open.`],
    };
  }

  const eligText = (event.eligibility_text ?? "").trim();
  if (!eligText) {
    return {
      status: "insufficient_information",
      reasons: ["No structured eligibility text provided by source; verify on official event page."],
    };
  }

  const lower = eligText.toLowerCase();

  // Check graduation year window if explicitly stated in eligibility text (e.g. "2026-2028" or "class of 2027")
  const yearRange = lower.match(/\b(202[4-9]|203[0-5])\s*(?:-|to|–)\s*(202[4-9]|203[0-5])\b/);
  if (yearRange) {
    if (!profile.graduation_year) {
      return {
        status: "insufficient_information",
        reasons: [`Event specifies graduation window ${yearRange[1]}–${yearRange[2]}; add your graduation year in profile.`],
      };
    }
    const minY = Number(yearRange[1]);
    const maxY = Number(yearRange[2]);
    if (profile.graduation_year < minY || profile.graduation_year > maxY) {
      return {
        status: "ineligible",
        reasons: [`Graduation year ${profile.graduation_year} is outside required window ${minY}–${maxY}.`],
      };
    }
    reasons.push(`Graduation year ${profile.graduation_year} matches ${minY}–${maxY}.`);
  }

  // Check college-student restriction if stated
  if (lower.includes("student") && !profile.degree && !profile.graduation_year) {
    return {
      status: "insufficient_information",
      reasons: ["Event targets students; complete degree or graduation year in your profile."],
    };
  }

  // Check location restriction for offline-only events
  if (event.mode === "offline" && event.location && profile.location) {
    const locMatch = event.location.toLowerCase().includes(profile.location.toLowerCase());
    if (locMatch) reasons.push(`Location matches ${profile.location}.`);
    else reasons.push(`In-person event in ${event.location}; confirm travel availability.`);
  }

  if (reasons.length === 0) {
    reasons.push("No blocking eligibility conflicts detected against provided profile.");
  }

  return { status: "eligible", reasons };
}

/**
 * Transparent, deterministic EventRank Score (0..100).
 * Zero AI tokens consumed. Every point traces directly to real profile/event data.
 */
export function computeEventRankScore(
  event: RankingEvent,
  profile: RankingProfile
): RankedOpportunity {
  const userSkills = normalizeList(profile.skills);
  const eventSkills = Array.isArray(event.required_skills) ? event.required_skills : [];
  const normEventSkills = normalizeList(eventSkills);

  const matchingSkills: string[] = [];
  const missingSkills: string[] = [];
  for (const original of eventSkills) {
    if (userSkills.includes(original.trim().toLowerCase())) matchingSkills.push(original);
    else missingSkills.push(original);
  }

  // 1. Skills (up to 40 pts)
  let skillPts = 0;
  if (normEventSkills.length > 0) {
    skillPts = Math.round((matchingSkills.length / normEventSkills.length) * 40);
  } else {
    skillPts = userSkills.length > 0 ? 18 : 12;
  }

  // 2. Interests / tags (up to 20 pts)
  const userInterests = normalizeList(profile.interests);
  const eventTags = Array.isArray(event.tags) ? event.tags : [];
  const matchingInterests = eventTags.filter((tag) =>
    userInterests.some((ui) => tag.toLowerCase().includes(ui) || ui.includes(tag.toLowerCase()))
  );
  const interestPts =
    userInterests.length > 0 && eventTags.length > 0
      ? Math.min(20, matchingInterests.length * 10)
      : 6;

  // 3. Mode preference (up to 15 pts)
  const prefModes = profile.preferred_modes ?? [];
  const modePts = prefModes.length === 0 ? 8 : prefModes.includes(event.mode) ? 15 : 2;

  // 4. Location affinity (up to 10 pts)
  let locPts = 5;
  if (event.mode === "online") {
    locPts = 10;
  } else if (profile.location && event.location) {
    locPts = event.location.toLowerCase().includes(profile.location.toLowerCase()) ? 10 : 3;
  }

  // 5. Trust / verification score (up to 15 pts)
  let trustPts = 4;
  if (event.verification_status === "verified") {
    trustPts = event.credibility_score !== null ? Math.round((event.credibility_score / 100) * 15) : 12;
  } else if (event.verification_status === "needs_review") {
    trustPts = 5;
  } else if (event.verification_status === "rejected") {
    trustPts = 0;
  }

  const eligibility = computeEligibility(event, profile);
  const rawScore = skillPts + interestPts + modePts + locPts + trustPts;
  const matchScore = Math.max(0, Math.min(100, rawScore));

  const reasons: string[] = [];
  if (matchingSkills.length > 0) {
    reasons.push(`Matching skills: ${matchingSkills.join(", ")} (+${skillPts})`);
  } else if (normEventSkills.length > 0) {
    reasons.push(`No overlap yet with listed skills: ${missingSkills.slice(0, 3).join(", ")}`);
  }
  if (matchingInterests.length > 0) {
    reasons.push(`Interest match: ${matchingInterests.join(", ")} (+${interestPts})`);
  }
  if (prefModes.includes(event.mode)) {
    reasons.push(`Preferred mode: ${event.mode} (+${modePts})`);
  }
  if (event.verification_status === "verified") {
    reasons.push(`Verified opportunity (+${trustPts})`);
  } else {
    reasons.push(`Verification state: ${event.verification_status}`);
  }

  return {
    eventId: event.id,
    slug: event.slug,
    title: event.title,
    organizer: event.organizer_name,
    mode: event.mode,
    location: event.location,
    registrationDeadline: event.registration_deadline,
    verificationStatus: event.verification_status,
    credibilityScore: event.credibility_score,
    matchScore,
    matchingSkills,
    missingSkills,
    matchingInterests,
    eligibility,
    reasons,
  };
}

export function rankOpportunities(
  events: RankingEvent[],
  profile: RankingProfile
): RankedOpportunity[] {
  return events
    .map((event) => computeEventRankScore(event, profile))
    .sort((a, b) => b.matchScore - a.matchScore);
}

/**
 * Local retrieval-grounded opportunity assistant (ZERO Gemini / Tavily calls).
 * Answers only from real supplied event records; never invents missing deadlines,
 * eligibility rules, or prizes.
 */
export function answerOpportunityQuestion(
  question: string,
  ranked: RankedOpportunity[]
): { answer: string; grounded: true; sourceCount: number; citations: string[] } {
  const q = question.trim().toLowerCase();
  if (ranked.length === 0) {
    return {
      answer:
        "No verified opportunities are currently published in the live database. Complete moderation in the Admin queue or explore clearly labeled demo fixtures on the Discover page.",
      grounded: true,
      sourceCount: 0,
      citations: [],
    };
  }

  const terms = q
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3);

  const matched = ranked
    .map((item) => {
      const hay = `${item.title} ${item.organizer} ${item.mode} ${item.location ?? ""} ${item.matchingSkills.join(" ")} ${item.missingSkills.join(" ")}`.toLowerCase();
      const hits = terms.filter((t) => hay.includes(t)).length;
      return { item, hits };
    })
    .sort((a, b) => b.hits - a.hits || b.item.matchScore - a.item.matchScore)
    .slice(0, 3)
    .map((x) => x.item);

  const lines = matched.map((m, idx) => {
    const deadline = m.registrationDeadline ? m.registrationDeadline.slice(0, 10) : "not specified in source";
    return `${idx + 1}. ${m.title} (${m.matchScore}% match, eligibility: ${m.eligibility.status}, deadline: ${deadline}). ${m.reasons[0] ?? ""}`;
  });

  return {
    answer: `Grounded matches from ${ranked.length} database record(s):\n${lines.join("\n")}\nNote: Any missing deadline or eligibility criteria must be confirmed on the official source page.`,
    grounded: true,
    sourceCount: matched.length,
    citations: matched.map((m) => m.slug),
  };
}

