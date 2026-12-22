import { useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { CheckCircle2, Compass, ShieldCheck, Sparkles, AlertTriangle } from "lucide-react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

interface StageSpec {
  id: number;
  code: string;
  label: string;
  headline: string;
  body: string;
  metricLabel: string;
  metricValue: string;
  icon: typeof Compass;
}

const STAGES: StageSpec[] = [
  {
    id: 0,
    code: "01",
    label: "Discover & deduplicate",
    headline: "Five platforms resolved into one canonical record.",
    body: "Unstop, Devpost, Devfolio, Hack2skill, and official college websites are normalized by URL hash and deterministic fingerprint so duplicate listings merge instead of cluttering feeds.",
    metricLabel: "Deduplication key",
    metricValue: "canonical_url_hash",
    icon: Compass,
  },
  {
    id: 1,
    code: "02",
    label: "Verify with evidence",
    headline: "Credibility checked before students ever click apply.",
    body: "Source domain trust, deadline consistency, and fee signals produce an evidence-backed score. Uncertain or single-source events route straight to the platform admin human review queue.",
    metricLabel: "Review guardrail",
    metricValue: "needs_review -> human",
    icon: ShieldCheck,
  },
  {
    id: 2,
    code: "03",
    label: "Recommend transparently",
    headline: "Ranked around real student skills and eligibility.",
    body: "Matches combine declared skills, preferred mode, location, and verified status — explaining why each hackathon surfaced instead of burying students in generic listings.",
    metricLabel: "Ranking basis",
    metricValue: "skills + mode + trust",
    icon: Sparkles,
  },
];

const SOURCE_NODES = [
  { name: "Unstop", y: 38, tier: "T4" },
  { name: "Devpost", y: 88, tier: "T4" },
  { name: "Devfolio", y: 138, tier: "T4" },
  { name: "Hack2skill", y: 188, tier: "T3" },
  { name: "College Site", y: 238, tier: "T5" },
];

export function PipelineStory() {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const visualRef = useRef<HTMLDivElement>(null);
  const [activeStage, setActiveStage] = useState(0);

  const { contextSafe } = useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add(
        "(min-width: 1024px) and (prefers-reduced-motion: no-preference)",
        () => {
          const pinEl = pinRef.current;
          if (!pinEl) return;

          const st = ScrollTrigger.create({
            trigger: pinEl,
            start: "top top+=24",
            end: "+=1100",
            pin: true,
            scrub: 0.4,
            anticipatePin: 1,
            onUpdate: (self) => {
              const idx = self.progress < 0.34 ? 0 : self.progress < 0.67 ? 1 : 2;
              setActiveStage((prev) => (prev === idx ? prev : idx));
            },
          });

          return () => st.kill();
        }
      );

      return () => mm.revert();
    },
    { scope: wrapperRef }
  );

  const selectStage = contextSafe((idx: number) => {
    setActiveStage(idx);
    if (visualRef.current) {
      gsap.fromTo(
        visualRef.current,
        { y: 10, opacity: 0.88 },
        { y: 0, opacity: 1, duration: 0.35, ease: "power2.out", clearProps: "transform,opacity" }
      );
    }
  });

  const stage = STAGES[activeStage];

  return (
    <section
      ref={wrapperRef}
      aria-label="How EventRanker processes hackathons"
      style={{
        backgroundColor: "var(--bg-forest)",
        color: "var(--ink-on-forest)",
        borderTop: "1px solid var(--line-forest)",
        borderBottom: "1px solid var(--line-forest)",
      }}
    >
      <div ref={pinRef} className="er-container py-16 md:py-20">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between pb-8" style={{ borderBottom: "1px solid var(--line-forest)" }}>
          <div>
            <p className="text-[13.5px] font-medium" style={{ color: "var(--accent-lime)" }}>
              From discovery to recommendation
            </p>
            <h2
              className="mt-1.5 text-[clamp(2.1rem,4vw,3.3rem)] leading-[1.04]"
              style={{ color: "var(--ink-on-forest)" }}
            >
              One disciplined pipeline.
            </h2>
          </div>
          <p className="text-[13.5px] max-w-sm" style={{ color: "var(--ink-on-forest-muted)" }}>
            Scroll to step through the pipeline on desktop, or select any stage directly.
          </p>
        </div>

        <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:items-center">
          {/* Left: Stage rail */}
          <div className="lg:col-span-5 space-y-2">
            {STAGES.map((item) => {
              const Icon = item.icon;
              const isActive = item.id === activeStage;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectStage(item.id)}
                  className="er-on-forest w-full text-left p-5 rounded-sm cursor-pointer transition-colors"
                  style={{
                    backgroundColor: isActive ? "var(--bg-forest-soft)" : "transparent",
                    border: `1px solid ${isActive ? "var(--accent-lime)" : "var(--line-forest)"}`,
                  }}
                  aria-pressed={isActive}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-2.5 text-[15px] font-semibold" style={{ color: "var(--ink-on-forest)" }}>
                      <Icon
                        size={17}
                        style={{ color: isActive ? "var(--accent-lime)" : "var(--ink-on-forest-muted)" }}
                        aria-hidden="true"
                      />
                      {item.label}
                    </span>
                    <span
                      className="er-mono text-[12px]"
                      style={{ color: isActive ? "var(--accent-lime)" : "var(--ink-on-forest-muted)" }}
                    >
                      {item.code}
                    </span>
                  </div>
                  <p
                    className="mt-2.5 text-[14px] leading-[1.55]"
                    style={{
                      color: isActive ? "var(--ink-on-forest)" : "var(--ink-on-forest-muted)",
                    }}
                  >
                    {item.body}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right: Animated Product Visualization */}
          <div className="lg:col-span-7">
            <div
              ref={visualRef}
              className="rounded-md p-6 md:p-8"
              style={{
                backgroundColor: "var(--bg-forest-deep)",
                border: "1px solid var(--line-forest)",
              }}
            >
              <div
                className="flex items-baseline justify-between gap-4 pb-4 mb-6"
                style={{ borderBottom: "1px solid var(--line-forest)" }}
              >
                <span className="er-display text-[1.7rem] leading-[1.08] min-w-0" style={{ color: "var(--ink-on-forest)" }}>
                  {stage.headline}
                </span>
                <span className="er-mono text-[11.5px] shrink-0 whitespace-nowrap" style={{ color: "var(--accent-lime)" }}>
                  demo illustration
                </span>
              </div>

              {/* Stage 01: Multi-source SVG convergence */}
              {activeStage === 0 && (
                <div className="space-y-4">
                  <svg
                    viewBox="0 0 600 276"
                    className="w-full h-auto"
                    role="img"
                    aria-label="Five hackathon platforms converging into one canonical deduplicated record"
                  >
                    {SOURCE_NODES.map((node, i) => (
                      <g key={node.name}>
                        <path
                          d={`M 164 ${node.y} C 280 ${node.y}, 310 138, 404 138`}
                          fill="none"
                          stroke={i === 4 || i === 0 || i === 2 ? "#c3dd4b" : "#376756"}
                          strokeWidth={i === 4 ? "2" : "1.4"}
                          strokeDasharray="6 6"
                          opacity={i === 4 ? "0.95" : "0.65"}
                        />
                        <rect
                          x="8"
                          y={node.y - 18}
                          width="156"
                          height="36"
                          rx="4"
                          fill="#17382d"
                          stroke="#2b5748"
                        />
                        <text
                          x="22"
                          y={node.y + 5}
                          fill="#f5f1e8"
                          fontSize="13"
                          fontFamily="Plus Jakarta Sans, sans-serif"
                          fontWeight="500"
                        >
                          {node.name}
                        </text>
                        <text
                          x="148"
                          y={node.y + 4}
                          textAnchor="end"
                          fill="#c3dd4b"
                          fontSize="11"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {node.tier}
                        </text>
                      </g>
                    ))}

                    <rect
                      x="404"
                      y="78"
                      width="188"
                      height="120"
                      rx="6"
                      fill="#102820"
                      stroke="#c3dd4b"
                      strokeWidth="1.5"
                    />
                    <text
                      x="422"
                      y="108"
                      fill="#c3dd4b"
                      fontSize="11"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      1 CANONICAL EVENT
                    </text>
                    <text
                      x="422"
                      y="134"
                      fill="#f5f1e8"
                      fontSize="15"
                      fontFamily="Instrument Serif, Georgia, serif"
                    >
                      Civic Grid Open
                    </text>
                    <text
                      x="422"
                      y="158"
                      fill="#bccfc7"
                      fontSize="11"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      5 links merged
                    </text>
                    <text
                      x="422"
                      y="176"
                      fill="#bccfc7"
                      fontSize="11"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      0 duplicate rows
                    </text>
                  </svg>
                </div>
              )}

              {/* Stage 02: AI + Human Verification Gate */}
              {activeStage === 1 && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div
                    className="rounded-sm p-4 space-y-3"
                    style={{ backgroundColor: "var(--bg-forest)", border: "1px solid var(--accent-lime)" }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold" style={{ color: "var(--accent-lime)" }}>
                        <CheckCircle2 size={15} aria-hidden="true" />
                        Auto-verified path
                      </span>
                      <span className="er-mono text-[12px]">92/100</span>
                    </div>
                    <p className="text-[13.5px]" style={{ color: "var(--ink-on-forest)" }}>
                      Civic Grid Open Hackathon
                    </p>
                    <ul className="space-y-1.5 text-[12.5px]" style={{ color: "var(--ink-on-forest-muted)" }}>
                      <li>+ Institutional .edu domain matched</li>
                      <li>+ Dates consistent across 2 sources</li>
                      <li>+ Zero hidden fee redirects</li>
                    </ul>
                  </div>

                  <div
                    className="rounded-sm p-4 space-y-3"
                    style={{ backgroundColor: "var(--bg-forest)", border: "1px solid #e2b154" }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold" style={{ color: "#f3c775" }}>
                        <AlertTriangle size={15} aria-hidden="true" />
                        Human review queue
                      </span>
                      <span className="er-mono text-[12px]">34/100</span>
                    </div>
                    <p className="text-[13.5px]" style={{ color: "var(--ink-on-forest)" }}>
                      Quick Bounty Weekend (Demo)
                    </p>
                    <ul className="space-y-1.5 text-[12.5px]" style={{ color: "var(--ink-on-forest-muted)" }}>
                      <li>- Missing official organizer domain</li>
                      <li>- External form lacks contact info</li>
                      <li>- Held from student feeds until reviewed</li>
                    </ul>
                  </div>
                </div>
              )}

              {/* Stage 03: Transparent Student Recommendation */}
              {activeStage === 2 && (
                <div className="space-y-3.5">
                  <div className="flex flex-wrap items-center gap-2 pb-3 text-[12.5px]" style={{ borderBottom: "1px solid var(--line-forest)", color: "var(--ink-on-forest-muted)" }}>
                    <span>Student profile:</span>
                    {["React", "TypeScript", "Node.js", "Hybrid"].map((chip) => (
                      <span
                        key={chip}
                        className="px-2 py-0.5 rounded-xs er-mono text-[11.5px]"
                        style={{ backgroundColor: "var(--bg-forest-soft)", color: "var(--accent-lime)" }}
                      >
                        {chip}
                      </span>
                    ))}
                  </div>

                  {[
                    { title: "Civic Grid Open Hackathon", score: 94, reason: "3/3 core skills + hybrid match" },
                    { title: "Campus AI Systems Challenge", score: 89, reason: "TypeScript + REST API match" },
                    { title: "Green Campus Energy Sprint", score: 76, reason: "React match · awaiting review" },
                  ].map((rec) => (
                    <div key={rec.title} className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2 text-[14px]">
                        <span className="font-medium">{rec.title}</span>
                        <span className="er-mono text-[12px]" style={{ color: "var(--accent-lime)" }}>
                          {rec.score}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-xs overflow-hidden" style={{ backgroundColor: "var(--bg-forest-soft)" }}>
                        <div
                          className="h-full origin-left"
                          style={{
                            backgroundColor: "var(--accent-lime)",
                            transform: `scaleX(${rec.score / 100})`,
                          }}
                        />
                      </div>
                      <p className="text-[12.5px]" style={{ color: "var(--ink-on-forest-muted)" }}>
                        {rec.reason}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <div
                className="mt-6 pt-4 flex flex-wrap items-center justify-between gap-2 text-[12.5px]"
                style={{ borderTop: "1px solid var(--line-forest)", color: "var(--ink-on-forest-muted)" }}
              >
                <span>{stage.metricLabel}</span>
                <code className="er-mono" style={{ color: "var(--ink-on-forest)" }}>
                  {stage.metricValue}
                </code>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
