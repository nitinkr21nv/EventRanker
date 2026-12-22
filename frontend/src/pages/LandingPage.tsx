import {
  Suspense,
  lazy,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link } from "react-router-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Eye,
  EyeOff,
  FileCheck2,
  Lock,
  ShieldCheck,
  Users,
} from "lucide-react";
import {
  INITIAL_ACHIEVEMENTS,
  INITIAL_APPROVAL_REQUESTS,
  INITIAL_CERTIFICATES,
  INITIAL_NOTICES,
  INITIAL_PARTICIPATIONS,
  INITIAL_TEAM_POSTS,
  formatLifecycleLabel,
  formatModeLabel,
} from "../data/demoData";
import { useDemoState } from "../context/DemoStateContext";
import { StaticCompassFallback } from "../components/journey/StaticCompassFallback";
import {
  MagneticWrap,
  ScrollProgressRule,
} from "../components/motion/MotionPrimitives";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const OpportunityScene = lazy(
  () => import("../components/journey/OpportunityScene")
);

const CHAPTERS = [
  { id: "journey-hero", label: "Compass", code: "01" },
  { id: "journey-discover", label: "Discover", code: "02" },
  { id: "journey-verify", label: "Verify", code: "03" },
  { id: "journey-recommend", label: "Recommend", code: "04" },
  { id: "journey-student", label: "Student", code: "05" },
  { id: "journey-college", label: "College", code: "06" },
  { id: "journey-final", label: "Begin", code: "07" },
] as const;

const DISCOVERY_SOURCES = [
  {
    name: "Devpost",
    role: "Global & student hackathons",
    tier: "Tier 4",
    signal: "URL hash matched",
  },
  {
    name: "Unstop",
    role: "Campus & national sprints",
    tier: "Tier 4",
    signal: "Merged duplicate",
  },
  {
    name: "Devfolio",
    role: "Builder community events",
    tier: "Tier 4",
    signal: "Deadlines aligned",
  },
  {
    name: "Hack2skill",
    role: "Enterprise & open tracks",
    tier: "Tier 3",
    signal: "Queued for review",
  },
  {
    name: "College Websites",
    role: "Official institutional notices",
    tier: "Tier 5",
    signal: "Primary authority",
  },
];

const SKILL_FILTERS = ["React", "TypeScript", "Python", "Hybrid", "Online"] as const;

function lerpColorHex(hexA: string, hexB: string, t: number): string {
  const clampT = Math.max(0, Math.min(1, t));
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  const rr = Math.round(ar + (br - ar) * clampT);
  const rg = Math.round(ag + (bg - ag) * clampT);
  const rb = Math.round(ab + (bb - ab) * clampT);
  return `rgb(${rr}, ${rg}, ${rb})`;
}

export function LandingPage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef(0);
  const { events } = useDemoState();

  const [activeChapter, setActiveChapter] = useState(0);
  const [staticMode, setStaticMode] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [prefersReduced, setPrefersReduced] = useState(false);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([
    "React",
    "TypeScript",
    "Hybrid",
  ]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReduced(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const show3D = !staticMode && !webglUnavailable && !prefersReduced;

  // Dynamic environment background synced smoothly to scroll progress
  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      const updateEnvironment = (p: number) => {
        progressRef.current = p;

        // Chapter indicator update
        const idx = Math.min(
          CHAPTERS.length - 1,
          Math.floor(p * CHAPTERS.length * 0.999)
        );
        setActiveChapter((prev) => (prev === idx ? prev : idx));

        // Continuous forward & reverse background transition
        const bgEl = bgRef.current;
        if (!bgEl) return;

        let color = "#f5f1e8";
        if (p < 0.04) {
          color = "#f5f1e8"; // Warm ivory studio hero
        } else if (p < 0.12) {
          color = lerpColorHex("#f5f1e8", "#102820", (p - 0.04) / 0.08); // Crisp early shift to forest
        } else if (p < 0.34) {
          color = lerpColorHex("#102820", "#081b15", (p - 0.12) / 0.22); // Midnight verify
        } else if (p < 0.56) {
          color = lerpColorHex("#081b15", "#0d261d", (p - 0.34) / 0.22); // Recommend emerald
        } else if (p < 0.86) {
          color = lerpColorHex("#0d261d", "#102820", (p - 0.56) / 0.30); // Student & College
        } else {
          color = lerpColorHex("#102820", "#0b1d17", (p - 0.86) / 0.14); // Serene closing
        }
        bgEl.style.backgroundColor = color;
      };

      const st = ScrollTrigger.create({
        trigger: rootRef.current,
        start: "top top",
        end: "bottom bottom",
        scrub: true,
        onUpdate: (self) => updateEnvironment(self.progress),
      });

      updateEnvironment(0);

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from("[data-journey-hero-in]", {
          y: 22,
          opacity: 0,
          duration: 0.78,
          stagger: 0.09,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });

        gsap.utils.toArray<HTMLElement>("[data-chapter-reveal]").forEach((el) => {
          gsap.fromTo(
            el,
            { y: 24 },
            {
              y: 0,
              duration: 0.65,
              ease: "power2.out",
              clearProps: "transform",
              immediateRender: false,
              scrollTrigger: {
                trigger: el,
                start: "top 90%",
                once: true,
              },
            }
          );
        });
      });

      return () => {
        st.kill();
        mm.revert();
      };
    },
    { scope: rootRef }
  );

  // Transparent live recommendation ranking driven by selected skill pills
  const rankedDemoEvents = useMemo(() => {
    const active = selectedSkills.map((s) => s.toLowerCase());
    return events
      .filter((e) => e.lifecycle === "registration_open")
      .map((event) => {
        const skillHits = event.requiredSkills.filter((sk) =>
          active.some((a) => sk.toLowerCase().includes(a))
        );
        const modeHit = active.includes(event.mode.toLowerCase()) ? 1 : 0;
        const trustBonus = event.verification === "verified" ? 18 : 4;
        const computed = Math.min(
          98,
          Math.max(38, 42 + skillHits.length * 16 + modeHit * 14 + trustBonus)
        );
        const reasons: string[] = [];
        if (skillHits.length > 0) reasons.push(`Skills: ${skillHits.join(", ")}`);
        if (modeHit) reasons.push(`Preferred mode: ${formatModeLabel(event.mode)}`);
        reasons.push(
          event.verification === "verified" ? "Verified (demo)" : "Pending human review"
        );
        return { event, computed, reasons };
      })
      .sort((a, b) => b.computed - a.computed);
  }, [events, selectedSkills]);

  function toggleSkill(skill: string) {
    setSelectedSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  }

  function jumpToChapter(id: string) {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth", block: "start" });
    }
  }

  return (
    <div ref={rootRef} className="relative overflow-x-clip">
      <ScrollProgressRule />

      {/* Coordinated Environment Backdrop (sits at z-0 above Layout ivory wrapper) */}
      <div
        ref={bgRef}
        aria-hidden="true"
        className="fixed inset-0 z-0"
        style={{ backgroundColor: "#f5f1e8" }}
      />

      {/* Single Coordinated 3D WebGL Canvas (lazy-loaded, zero cost on dashboards) */}
      {show3D && (
        <Suspense fallback={null}>
          <OpportunityScene
            progressRef={progressRef}
            onUnavailable={() => setWebglUnavailable(true)}
          />
        </Suspense>
      )}

      {/* Right-Edge Vertical Chapter Progress Rail (ticks only; label on hover) */}
      <nav
        aria-label="Opportunity Journey chapters"
        className="fixed right-2.5 md:right-4 top-1/2 -translate-y-1/2 z-30 hidden sm:flex flex-col items-end gap-3"
      >
        {CHAPTERS.map((ch, idx) => {
          const isCurrent = idx === activeChapter;
          const isLightBg = activeChapter === 0;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => jumpToChapter(ch.id)}
              className="group relative flex items-center justify-end bg-transparent border-0 cursor-pointer p-1"
              aria-label={`Jump to chapter ${ch.code}: ${ch.label}`}
              aria-current={isCurrent ? "step" : undefined}
            >
              <span
                className="pointer-events-none absolute right-7 er-mono text-[11px] px-2 py-0.5 rounded-xs whitespace-nowrap opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity"
                style={{
                  backgroundColor: isLightBg ? "#102820" : "#0b1d17",
                  color: "#f5f1e8",
                  border: "1px solid rgba(195,221,75,0.3)",
                }}
              >
                {ch.code} {ch.label}
              </span>
              <span
                className="block rounded-full transition-all"
                style={{
                  width: isCurrent ? "18px" : "8px",
                  height: "2px",
                  backgroundColor: isCurrent
                    ? isLightBg
                      ? "#0e7a52"
                      : "#c3dd4b"
                    : isLightBg
                      ? "rgba(16,40,32,0.32)"
                      : "rgba(245,241,232,0.35)",
                }}
              />
            </button>
          );
        })}
      </nav>

      {/* Subtle Motion / Skip-3D Accessibility Control (bottom-left to stay clear of footer links) */}
      <div className="fixed bottom-4 left-4 z-30">
        <button
          type="button"
          onClick={() => setStaticMode((s) => !s)}
          className="inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-[12px] font-medium cursor-pointer"
          style={{
            backgroundColor:
              activeChapter === 0 ? "rgba(251,249,244,0.92)" : "rgba(11,29,23,0.9)",
            color: activeChapter === 0 ? "#102820" : "#f5f1e8",
            border:
              activeChapter === 0
                ? "1px solid rgba(16,40,32,0.18)"
                : "1px solid rgba(195,221,75,0.28)",
          }}
          aria-pressed={staticMode}
        >
          {show3D ? (
            <>
              <EyeOff size={13} aria-hidden="true" />
              Static view
            </>
          ) : (
            <>
              <Eye size={13} aria-hidden="true" />
              {webglUnavailable || prefersReduced ? "Static fallback" : "Enable 3D"}
            </>
          )}
        </button>
      </div>

      {/* ==================================================================== */}
      {/* CHAPTER 01: HERO — Warm Ivory Studio + Faceted Emerald Compass       */}
      {/* ==================================================================== */}
      <section
        id="journey-hero"
        className="relative z-10 min-h-[86vh] flex items-center py-14 md:py-20"
        style={{ color: "#12241d" }}
      >
        <div className="er-container">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div
              className="lg:col-span-6 rounded-md p-4 sm:p-5 lg:p-0 bg-[#f5f1e8]/95 lg:bg-transparent"
              style={{
                backgroundImage:
                  "radial-gradient(ellipse at 30% 40%, rgba(245,241,232,0.88) 0%, rgba(245,241,232,0) 78%)",
              }}
            >
              <p
                data-journey-hero-in
                className="er-mono text-[12px] mb-4 inline-flex items-center gap-2 px-2.5 py-1 rounded-xs"
                style={{
                  backgroundColor: "rgba(16,40,32,0.06)",
                  color: "#0e6b48",
                }}
              >
                01 · The Opportunity Journey
              </p>

              <h1
                data-journey-hero-in
                className="text-[clamp(3rem,6.5vw,5.4rem)] leading-[0.96]"
                style={{ color: "#102820" }}
              >
                Find your next breakthrough.
              </h1>

              <p
                data-journey-hero-in
                className="mt-6 max-w-lg text-[17.5px] leading-[1.6]"
                style={{ color: "#344940" }}
              >
                Discover relevant hackathons, evaluate their credibility and turn
                opportunities into achievements.
              </p>

              <div
                data-journey-hero-in
                className="mt-9 flex flex-wrap items-center gap-3.5"
              >
                <MagneticWrap>
                  <Link to="/discover" className="er-btn-forest group py-3 px-5 text-[14.5px]">
                    Explore Hackathons
                    <ArrowRight size={16} className="er-arrow-shift" aria-hidden="true" />
                  </Link>
                </MagneticWrap>
                <Link
                  to="/register"
                  className="er-btn-outline py-3 px-5 text-[14.5px]"
                  style={{
                    borderColor: "#102820",
                    color: "#102820",
                    backgroundColor: "rgba(251,249,244,0.8)",
                  }}
                >
                  Get Started
                </Link>
              </div>

              <button
                type="button"
                onClick={() => jumpToChapter("journey-discover")}
                className="mt-10 text-[13px] font-medium underline bg-transparent border-0 cursor-pointer p-0"
                style={{ color: "#43574f", textUnderlineOffset: "4px" }}
              >
                Scroll to begin the journey
              </button>
            </div>

            {/* Right slot holds either open breathing room for the 3D Compass or the SVG fallback */}
            <div className="lg:col-span-6 flex items-center justify-center min-h-[280px] md:min-h-[380px]">
              {!show3D && <StaticCompassFallback />}
            </div>
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* CHAPTER 02: DISCOVER — Multi-Source Network Entering Engine          */}
      {/* ==================================================================== */}
      <section
        id="journey-discover"
        className="relative z-10 py-24 md:py-32"
        style={{ color: "#f5f1e8" }}
      >
        <div className="er-container">
          <div data-chapter-reveal className="max-w-2xl">
            <p className="er-mono text-[12px]" style={{ color: "#c3dd4b" }}>
              02 · Discover
            </p>
            <h2
              className="mt-2 text-[clamp(2.3rem,4.6vw,3.9rem)] leading-[1.02]"
              style={{ color: "#f5f1e8" }}
            >
              Every credible platform, flowing into one index.
            </h2>
            <p
              className="mt-4 text-[16px] leading-[1.65]"
              style={{ color: "#c2d4cc" }}
            >
              Planned free-tier Tavily discovery pulls listings from Devpost, Unstop,
              Devfolio, Hack2skill, and official college websites — merging duplicates
              through normalized URL hashes.
            </p>
          </div>

          <div
            data-chapter-reveal
            className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
          >
            {DISCOVERY_SOURCES.map((src) => (
              <div
                key={src.name}
                className="p-5 rounded-sm"
                style={{
                  backgroundColor: "rgba(11, 29, 23, 0.84)",
                  border: "1px solid rgba(195, 221, 75, 0.2)",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="er-mono text-[11px]" style={{ color: "#c3dd4b" }}>
                    {src.tier}
                  </span>
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: "#c3dd4b" }}
                    aria-hidden="true"
                  />
                </div>
                <h3
                  className="mt-4 text-[1.6rem] leading-tight"
                  style={{ color: "#f5f1e8" }}
                >
                  {src.name}
                </h3>
                <p className="mt-1.5 text-[13px]" style={{ color: "#b6cabf" }}>
                  {src.role}
                </p>
                <p
                  className="mt-4 pt-3 er-mono text-[11px]"
                  style={{
                    borderTop: "1px solid rgba(245,241,232,0.12)",
                    color: "#d9e89b",
                  }}
                >
                  {src.signal}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* CHAPTER 03: VERIFY — Scanning Environment & Evidence Guardrails      */}
      {/* ==================================================================== */}
      <section
        id="journey-verify"
        className="relative z-10 py-24 md:py-32"
        style={{ color: "#f5f1e8" }}
      >
        <div className="er-container grid gap-10 lg:grid-cols-12 lg:items-center">
          <div data-chapter-reveal className="lg:col-span-5">
            <p className="er-mono text-[12px]" style={{ color: "#c3dd4b" }}>
              03 · Verify (demo visualization)
            </p>
            <h2
              className="mt-2 text-[clamp(2.3rem,4.4vw,3.6rem)] leading-[1.03]"
              style={{ color: "#f5f1e8" }}
            >
              Evidence scanned before students apply.
            </h2>
            <p
              className="mt-4 text-[15.5px] leading-[1.65]"
              style={{ color: "#c2d4cc" }}
            >
              Domain authority, duplicate matching, deadline consistency, and fee checks
              run together. Ambiguous or suspicious listings are held in the human review
              queue until a platform moderator approves or rejects them.
            </p>
          </div>

          <div data-chapter-reveal className="lg:col-span-7 space-y-3.5">
            <div
              className="p-5 md:p-6 rounded-sm"
              style={{
                backgroundColor: "rgba(8, 27, 21, 0.88)",
                border: "1px solid rgba(195, 221, 75, 0.36)",
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3" style={{ borderBottom: "1px solid rgba(245,241,232,0.12)" }}>
                <span className="inline-flex items-center gap-2 font-semibold text-[15px]">
                  <ShieldCheck size={17} style={{ color: "#c3dd4b" }} aria-hidden="true" />
                  Civic Grid Open Hackathon
                </span>
                <span className="er-mono text-[12px]" style={{ color: "#c3dd4b" }}>
                  92/100 · Verified (demo)
                </span>
              </div>
              <ul className="mt-3.5 space-y-2 text-[14px]" style={{ color: "#d5e4dd" }}>
                <li>+ Official .edu domain matched secondary Devfolio listing</li>
                <li>+ Canonical URL hash merged 2 sources (0 duplicates stored)</li>
                <li>+ No hidden registration fees or suspicious redirects</li>
              </ul>
            </div>

            <div
              className="p-5 md:p-6 rounded-sm"
              style={{
                backgroundColor: "rgba(8, 27, 21, 0.86)",
                border: "1px solid rgba(243, 199, 117, 0.42)",
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3" style={{ borderBottom: "1px solid rgba(245,241,232,0.12)" }}>
                <span className="font-semibold text-[15px]">
                  Quick Bounty Weekend (Demo)
                </span>
                <span className="er-mono text-[12px]" style={{ color: "#f3c775" }}>
                  34/100 · Human review queue
                </span>
              </div>
              <p className="mt-3 text-[14px]" style={{ color: "#d5e4dd" }}>
                Missing organizer domain and external form contact details. Held out of
                verified discovery feeds pending moderator verification.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* CHAPTER 04: RECOMMEND — Live Transparent Re-Ranking                  */}
      {/* ==================================================================== */}
      <section
        id="journey-recommend"
        className="relative z-10 py-24 md:py-32"
        style={{ color: "#f5f1e8" }}
      >
        <div className="er-container">
          <div data-chapter-reveal className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="er-mono text-[12px]" style={{ color: "#c3dd4b" }}>
                04 · Recommend (interactive demo)
              </p>
              <h2
                className="mt-2 text-[clamp(2.3rem,4.4vw,3.6rem)] leading-[1.03]"
                style={{ color: "#f5f1e8" }}
              >
                Toggle your skills. Watch rankings reorganize.
              </h2>
            </div>

            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter recommendation factors">
              {SKILL_FILTERS.map((skill) => {
                const active = selectedSkills.includes(skill);
                return (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => toggleSkill(skill)}
                    aria-pressed={active}
                    className="er-on-forest er-mono text-[12.5px] px-3 py-1.5 rounded-sm cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? "#c3dd4b" : "rgba(11,29,23,0.75)",
                      color: active ? "#102820" : "#f5f1e8",
                      border: `1px solid ${active ? "#c3dd4b" : "rgba(245,241,232,0.24)"}`,
                    }}
                  >
                    {skill}
                  </button>
                );
              })}
            </div>
          </div>

          <div data-chapter-reveal className="mt-10 grid gap-4 md:grid-cols-2">
            {rankedDemoEvents.map(({ event, computed, reasons }, rankIdx) => (
              <Link
                key={event.id}
                to={`/events/${event.slug}`}
                className="er-on-forest group block p-6 rounded-sm transition-colors"
                style={{
                  backgroundColor: "rgba(11, 29, 23, 0.88)",
                  border: `1px solid ${
                    rankIdx === 0 ? "rgba(195,221,75,0.6)" : "rgba(245,241,232,0.16)"
                  }`,
                  textDecoration: "none",
                  color: "#f5f1e8",
                }}
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span className="er-mono text-[12px]" style={{ color: "#c3dd4b" }}>
                    Rank 0{rankIdx + 1} · {formatLifecycleLabel(event.lifecycle)}
                  </span>
                  <span className="er-mono text-[13px] font-medium">
                    {computed}% match
                  </span>
                </div>
                <h3
                  className="mt-2.5 text-[1.75rem] leading-[1.12]"
                  style={{ color: "#f5f1e8" }}
                >
                  {event.title}
                </h3>
                <div
                  className="mt-3 h-1.5 w-full rounded-xs overflow-hidden"
                  style={{ backgroundColor: "rgba(245,241,232,0.12)" }}
                >
                  <div
                    className="h-full origin-left"
                    style={{
                      backgroundColor: rankIdx === 0 ? "#c3dd4b" : "#37b283",
                      transform: `scaleX(${computed / 100})`,
                      transition: "transform 360ms cubic-bezier(0.22, 1, 0.36, 1)",
                    }}
                  />
                </div>
                <p className="mt-3 text-[13px]" style={{ color: "#bdd0c8" }}>
                  {reasons.join(" · ")}
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* CHAPTER 05: STUDENT JOURNEY — Real Dashboard Preview                 */}
      {/* ==================================================================== */}
      <section
        id="journey-student"
        className="relative z-10 py-24 md:py-32"
        style={{ color: "#f5f1e8" }}
      >
        <div className="er-container">
          <div data-chapter-reveal className="max-w-2xl">
            <p className="er-mono text-[12px]" style={{ color: "#c3dd4b" }}>
              05 · Student journey
            </p>
            <h2
              className="mt-2 text-[clamp(2.3rem,4.4vw,3.6rem)] leading-[1.03]"
              style={{ color: "#f5f1e8" }}
            >
              From first application to permanent proof.
            </h2>
          </div>

          <div
            data-chapter-reveal
            className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4"
          >
            <div
              className="p-5 rounded-sm"
              style={{
                backgroundColor: "rgba(11, 29, 23, 0.88)",
                border: "1px solid rgba(245,241,232,0.16)",
              }}
            >
              <CheckCircle2 size={18} style={{ color: "#c3dd4b" }} aria-hidden="true" />
              <h3 className="mt-3 text-[1.55rem]" style={{ color: "#f5f1e8" }}>
                Applications
              </h3>
              <p className="mt-1.5 text-[13.5px]" style={{ color: "#bdd0c8" }}>
                {INITIAL_PARTICIPATIONS.length} retained demo records with outcomes kept
                even after archiving.
              </p>
            </div>

            <div
              className="p-5 rounded-sm"
              style={{
                backgroundColor: "rgba(11, 29, 23, 0.88)",
                border: "1px solid rgba(245,241,232,0.16)",
              }}
            >
              <Users size={18} style={{ color: "#c3dd4b" }} aria-hidden="true" />
              <h3 className="mt-3 text-[1.55rem]" style={{ color: "#f5f1e8" }}>
                Team finder
              </h3>
              <p className="mt-1.5 text-[13.5px]" style={{ color: "#bdd0c8" }}>
                {INITIAL_TEAM_POSTS.length} active demo team posts matched by required
                skills.
              </p>
            </div>

            <div
              className="p-5 rounded-sm"
              style={{
                backgroundColor: "rgba(11, 29, 23, 0.88)",
                border: "1px solid rgba(245,241,232,0.16)",
              }}
            >
              <Award size={18} style={{ color: "#c3dd4b" }} aria-hidden="true" />
              <h3 className="mt-3 text-[1.55rem]" style={{ color: "#f5f1e8" }}>
                Achievements
              </h3>
              <p className="mt-1.5 text-[13.5px]" style={{ color: "#bdd0c8" }}>
                {INITIAL_ACHIEVEMENTS.map((a) => a.category).join(" & ")} milestones
                linked to participations.
              </p>
            </div>

            <div
              className="p-5 rounded-sm"
              style={{
                backgroundColor: "rgba(11, 29, 23, 0.88)",
                border: "1px solid rgba(195,221,75,0.34)",
              }}
            >
              <Lock size={18} style={{ color: "#c3dd4b" }} aria-hidden="true" />
              <h3 className="mt-3 text-[1.55rem]" style={{ color: "#f5f1e8" }}>
                Certificates
              </h3>
              <p className="mt-1.5 text-[13.5px]" style={{ color: "#bdd0c8" }}>
                {INITIAL_CERTIFICATES.length} demo items in private 2 MB bucket with
                SHA-256 checks.
              </p>
            </div>
          </div>

          <div className="mt-6">
            <Link to="/student" className="er-btn-primary er-on-forest group">
              Open Student Dashboard
              <ArrowRight size={15} className="er-arrow-shift" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* CHAPTER 06: COLLEGE EXPERIENCE — Connected Institutional Control     */}
      {/* ==================================================================== */}
      <section
        id="journey-college"
        className="relative z-10 py-24 md:py-32"
        style={{ color: "#f5f1e8" }}
      >
        <div className="er-container grid gap-10 lg:grid-cols-12 lg:items-center">
          <div data-chapter-reveal className="lg:col-span-5">
            <p className="er-mono text-[12px]" style={{ color: "#c3dd4b" }}>
              06 · College experience
            </p>
            <h2
              className="mt-2 text-[clamp(2.3rem,4.4vw,3.6rem)] leading-[1.03]"
              style={{ color: "#f5f1e8" }}
            >
              One campus tenant, cleanly connected.
            </h2>
            <p
              className="mt-4 text-[15.5px] leading-[1.65]"
              style={{ color: "#c2d4cc" }}
            >
              Row-Level Security isolates every institution. Coordinators oversee
              authorized students, send notices, publish pending hackathons, and decide
              duty-leave requests from one dashboard.
            </p>
            <Link
              to="/college"
              className="mt-6 er-btn-outline-forest er-on-forest group inline-flex"
            >
              Preview College Dashboard
              <ArrowRight size={15} className="er-arrow-shift" aria-hidden="true" />
            </Link>
          </div>

          <div data-chapter-reveal className="lg:col-span-7">
            <div
              className="rounded-md p-6 md:p-7 space-y-4"
              style={{
                backgroundColor: "rgba(11, 29, 23, 0.9)",
                border: "1px solid rgba(245,241,232,0.18)",
              }}
            >
              <div className="flex items-center justify-between pb-3 text-[12.5px]" style={{ borderBottom: "1px solid rgba(245,241,232,0.12)", color: "#bdd0c8" }}>
                <span className="inline-flex items-center gap-2 font-medium">
                  <FileCheck2 size={15} style={{ color: "#c3dd4b" }} aria-hidden="true" />
                  College coordination preview
                </span>
                <span className="er-mono">demo fixture</span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="p-4 rounded-sm" style={{ backgroundColor: "rgba(23,56,45,0.75)", border: "1px solid rgba(245,241,232,0.12)" }}>
                  <p className="er-mono text-[11px]" style={{ color: "#c3dd4b" }}>
                    NOTICES ({INITIAL_NOTICES.length})
                  </p>
                  <p className="mt-1.5 text-[14px] font-medium">
                    {INITIAL_NOTICES[0].title}
                  </p>
                </div>
                <div className="p-4 rounded-sm" style={{ backgroundColor: "rgba(23,56,45,0.75)", border: "1px solid rgba(245,241,232,0.12)" }}>
                  <p className="er-mono text-[11px]" style={{ color: "#c3dd4b" }}>
                    APPROVALS ({INITIAL_APPROVAL_REQUESTS.length})
                  </p>
                  <p className="mt-1.5 text-[14px] font-medium">
                    {INITIAL_APPROVAL_REQUESTS[0].studentName}
                  </p>
                  <p className="mt-0.5 text-[12.5px]" style={{ color: "#bdd0c8" }}>
                    {INITIAL_APPROVAL_REQUESTS[0].eventTitle}
                  </p>
                </div>
              </div>

              <svg
                viewBox="0 0 560 44"
                className="w-full h-auto"
                aria-hidden="true"
              >
                <line x1="12" y1="22" x2="548" y2="22" stroke="#c3dd4b" strokeOpacity="0.45" strokeDasharray="5 6" />
                <circle cx="140" cy="22" r="5" fill="#c3dd4b" />
                <circle cx="280" cy="22" r="5" fill="#20a473" />
                <circle cx="420" cy="22" r="5" fill="#c3dd4b" />
              </svg>

              <p className="text-[13px] flex flex-wrap justify-between gap-2" style={{ color: "#bdd0c8" }}>
                <span>Student participation</span>
                <span>Pending event publishing</span>
                <span>Leave &amp; certificate approvals</span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* CHAPTER 07: FINAL EXPERIENCE — Reassembled Compass & Closing CTA     */}
      {/* ==================================================================== */}
      <section
        id="journey-final"
        className="relative z-10 min-h-[72vh] flex items-center py-24"
        style={{ color: "#f5f1e8" }}
      >
        <div className="er-container text-center">
          <div data-chapter-reveal className="max-w-2xl mx-auto">
            <p className="er-mono text-[12px]" style={{ color: "#c3dd4b" }}>
              07 · Begin your journey
            </p>
            <h2
              className="mt-3 text-[clamp(2.6rem,5.4vw,4.5rem)] leading-[0.98]"
              style={{ color: "#f5f1e8" }}
            >
              Ready to build something verified?
            </h2>
            <p
              className="mt-5 text-[16.5px] leading-[1.6]"
              style={{ color: "#c2d4cc" }}
            >
              Step into the discovery catalog or create a student workspace. All demo
              records stay clearly labeled while live discovery arrives in Phase 3.
            </p>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
              <MagneticWrap>
                <Link to="/discover" className="er-btn-primary er-on-forest group py-3 px-6">
                  Explore Hackathons
                  <ArrowRight size={16} className="er-arrow-shift" aria-hidden="true" />
                </Link>
              </MagneticWrap>
              <Link to="/register" className="er-btn-outline-forest er-on-forest py-3 px-6">
                Get Started
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
