import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ArrowRight, CheckCircle2, FileCheck2, ShieldCheck } from "lucide-react";

gsap.registerPlugin(useGSAP);

type RoleKey = "student" | "college" | "admin";

const ROLE_DATA: Record<
  RoleKey,
  {
    label: string;
    to: string;
    cta: string;
    heading: string;
    description: string;
    rows: { title: string; meta: string; status: string }[];
    icon: typeof CheckCircle2;
  }
> = {
  student: {
    label: "Student",
    to: "/student",
    cta: "Open student workspace",
    heading: "Track opportunities, teams, and lasting certificates.",
    description:
      "Personalized matches with match reasons, saved bookmarks, team finder posts, achievements, and private 2 MB certificate metadata.",
    rows: [
      { title: "Civic Grid Open Hackathon", meta: "Hybrid · 94% match", status: "Recommended" },
      { title: "Accessible Web Buildathon", meta: "Team: FocusLine", status: "Completed" },
      { title: "Autumn Systems Certificate", meta: "PDF · 412 KB · private", status: "Retained" },
    ],
    icon: CheckCircle2,
  },
  college: {
    label: "College admin",
    to: "/college",
    cta: "Open college portal",
    heading: "Manage participation without cross-college leakage.",
    description:
      "Scoped strictly to one college tenant under RLS. Authorize students, publish pending hackathons, broadcast notices, and approve leave requests.",
    rows: [
      { title: "Authorized student roster", meta: "Department-level tracking", status: "RLS scoped" },
      { title: "Annual Campus Sprint", meta: "Submitted for verification", status: "Pending" },
      { title: "Duty-leave approval request", meta: "Computer Engineering", status: "Awaiting review" },
    ],
    icon: FileCheck2,
  },
  admin: {
    label: "Platform admin",
    to: "/admin",
    cta: "Open admin queue",
    heading: "Moderate credibility and guard free-tier API budgets.",
    description:
      "Inspect flagged listings in the human review queue, archive completed events without deleting student records, and monitor Tavily & Gemini quotas.",
    rows: [
      { title: "Quick Bounty Weekend (Demo)", meta: "Credibility 34/100", status: "Needs review" },
      { title: "Tavily discovery budget", meta: "0 / 25 daily (demo)", status: "Guarded" },
      { title: "Gemini verification budget", meta: "0 / 50 daily (demo)", status: "Guarded" },
    ],
    icon: ShieldCheck,
  },
};

export function RolePreviewBand() {
  const [role, setRole] = useState<RoleKey>("student");
  const panelRef = useRef<HTMLDivElement>(null);
  const { contextSafe } = useGSAP({ scope: panelRef });

  const switchRole = contextSafe((next: RoleKey) => {
    setRole(next);
    if (panelRef.current) {
      gsap.fromTo(
        panelRef.current,
        { y: 12, opacity: 0.8 },
        { y: 0, opacity: 1, duration: 0.35, ease: "power2.out", clearProps: "transform,opacity" }
      );
    }
  });

  const active = ROLE_DATA[role];
  const Icon = active.icon;

  return (
    <section
      className="py-16 md:py-24"
      style={{
        backgroundColor: "var(--bg-sand)",
        borderTop: "1px solid var(--line-subtle)",
      }}
    >
      <div className="er-container">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-xl">
            <p className="text-[13px] font-medium" style={{ color: "var(--ink-muted)" }}>
              Role-aware product preview
            </p>
            <h2 className="mt-1.5 text-[clamp(2.1rem,3.6vw,3.05rem)] leading-[1.06]">
              Built around three real workflows.
            </h2>
          </div>

          <div
            className="inline-flex p-1 rounded-sm self-start"
            style={{ backgroundColor: "var(--bg-paper)", border: "1px solid var(--line-subtle)" }}
            role="tablist"
            aria-label="Preview workspace by role"
          >
            {(Object.keys(ROLE_DATA) as RoleKey[]).map((key) => {
              const selected = key === role;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => switchRole(key)}
                  className="px-4 py-2 text-[13.5px] font-medium rounded-xs cursor-pointer transition-colors"
                  style={{
                    backgroundColor: selected ? "var(--bg-forest)" : "transparent",
                    color: selected ? "var(--ink-on-forest)" : "var(--ink-secondary)",
                    border: "none",
                  }}
                >
                  {ROLE_DATA[key].label}
                </button>
              );
            })}
          </div>
        </div>

        <div
          ref={panelRef}
          className="mt-8 grid gap-8 lg:grid-cols-12 rounded-md p-7 md:p-10"
          style={{
            backgroundColor: "var(--bg-paper)",
            border: "1px solid var(--line-subtle)",
          }}
        >
          <div className="lg:col-span-5 flex flex-col justify-between gap-6">
            <div>
              <span
                className="inline-flex items-center gap-2 text-[13px] font-semibold"
                style={{ color: "var(--bg-forest)" }}
              >
                <Icon size={16} aria-hidden="true" />
                {active.label} workspace
              </span>
              <h3 className="mt-3 text-[2rem] leading-[1.1]">{active.heading}</h3>
              <p className="mt-3 text-[15px] leading-[1.6]" style={{ color: "var(--ink-secondary)" }}>
                {active.description}
              </p>
            </div>
            <div>
              <Link to={active.to} className="er-btn-forest group">
                {active.cta}
                <ArrowRight size={15} className="er-arrow-shift" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="er-surface p-5 md:p-6" style={{ backgroundColor: "var(--bg-ivory)" }}>
              <div
                className="flex items-center justify-between pb-3 text-[12.5px]"
                style={{ borderBottom: "1px solid var(--line-subtle)", color: "var(--ink-muted)" }}
              >
                <span>Preview ledger</span>
                <span className="er-mono">demo fixture</span>
              </div>
              <div>
                {active.rows.map((row) => (
                  <div
                    key={row.title}
                    className="er-rule-row py-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-semibold text-[15px]">{row.title}</p>
                      <p className="text-[13px]" style={{ color: "var(--ink-secondary)" }}>
                        {row.meta}
                      </p>
                    </div>
                    <span
                      className="er-mono text-[12px] px-2.5 py-1 rounded-xs"
                      style={{
                        backgroundColor: "var(--bg-forest)",
                        color: "var(--accent-lime)",
                      }}
                    >
                      {row.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
