import type { ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import { useDemoState } from "../context/DemoStateContext";

export interface DashboardTab {
  id: string;
  label: string;
  count?: number;
}

export function DashboardShell({
  roleLabel,
  title,
  subtitle,
  tabs,
  activeTab,
  onTabChange,
  actions,
  children,
}: {
  roleLabel: string;
  title: string;
  subtitle: string;
  tabs: DashboardTab[];
  activeTab: string;
  onTabChange: (id: string) => void;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { resetDemoState } = useDemoState();

  return (
    <div className="py-8 md:py-12">
      <div className="er-container">
        <div className="flex flex-col gap-4 pb-6 md:flex-row md:items-end md:justify-between" style={{ borderBottom: "1px solid var(--line-subtle)" }}>
          <div>
            <p className="text-[13px] font-medium" style={{ color: "var(--ink-muted)" }}>
              {roleLabel} — local demo workspace
            </p>
            <h1 className="mt-1 text-[clamp(2rem,3.6vw,2.85rem)] leading-[1.05]" style={{ color: "var(--ink-primary)" }}>
              {title}
            </h1>
            <p className="mt-2 max-w-2xl text-[15px]" style={{ color: "var(--ink-secondary)" }}>
              {subtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {actions}
            <button
              type="button"
              onClick={resetDemoState}
              className="er-btn-outline text-[13px] py-2 px-3"
              title="Reset local demo fixtures"
            >
              <RotateCcw size={14} aria-hidden="true" />
              Reset demo
            </button>
          </div>
        </div>

        <div className="mt-6 grid gap-8 lg:grid-cols-12">
          {/* Sidebar tabs on desktop, scrollable strip on mobile */}
          <aside className="lg:col-span-3" aria-label="Dashboard sections">
            <nav className="flex gap-1.5 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
              {tabs.map((tab) => {
                const isActive = tab.id === activeTab;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onTabChange(tab.id)}
                    className="flex items-center justify-between gap-3 rounded-sm px-3.5 py-2.5 text-left text-[14px] font-medium whitespace-nowrap cursor-pointer transition-colors"
                    style={{
                      backgroundColor: isActive ? "var(--bg-forest)" : "transparent",
                      color: isActive ? "var(--ink-on-forest)" : "var(--ink-secondary)",
                      border: `1px solid ${isActive ? "var(--bg-forest)" : "transparent"}`,
                    }}
                    aria-current={isActive ? "page" : undefined}
                  >
                    <span>{tab.label}</span>
                    {typeof tab.count === "number" && (
                      <span
                        className="er-mono text-[12px] px-1.5 py-0.5 rounded-xs"
                        style={{
                          backgroundColor: isActive ? "var(--bg-forest-soft)" : "var(--bg-sand)",
                          color: isActive ? "var(--accent-lime)" : "var(--ink-muted)",
                        }}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </aside>

          <section className="lg:col-span-9 min-w-0">{children}</section>
        </div>
      </div>
    </div>
  );
}
