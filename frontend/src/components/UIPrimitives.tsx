import type { ReactNode } from "react";
import { AlertCircle, Inbox } from "lucide-react";
import type { VerificationStatus } from "../data/demoData";

export function StatusTag({
  tone,
  children,
}: {
  tone: "verified" | "review" | "rejected" | "neutral" | "forest";
  children: ReactNode;
}) {
  const palette = {
    verified: { bg: "var(--status-verified-bg)", fg: "var(--status-verified)" },
    review: { bg: "var(--status-review-bg)", fg: "var(--status-review)" },
    rejected: { bg: "var(--status-rejected-bg)", fg: "var(--status-rejected)" },
    neutral: { bg: "var(--status-neutral-bg)", fg: "var(--status-neutral)" },
    forest: { bg: "var(--bg-forest)", fg: "var(--accent-lime)" },
  }[tone];

  return (
    <span
      className="inline-flex items-center px-2 py-0.5 text-[12px] font-medium rounded-sm whitespace-nowrap"
      style={{ backgroundColor: palette.bg, color: palette.fg }}
    >
      {children}
    </span>
  );
}

export function verificationTone(
  status: VerificationStatus
): "verified" | "review" | "rejected" | "neutral" {
  switch (status) {
    case "verified":
      return "verified";
    case "needs_review":
    case "pending":
      return "review";
    case "rejected":
      return "rejected";
  }
}

export function ScoreMeter({
  value,
  max = 100,
  tone = "forest",
  label,
}: {
  value: number;
  max?: number;
  tone?: "forest" | "lime" | "review" | "rejected";
  label?: string;
}) {
  const ratio = Math.max(0, Math.min(1, max > 0 ? value / max : 0));
  const fillColor = {
    forest: "var(--bg-forest)",
    lime: "var(--accent-lime)",
    review: "var(--status-review)",
    rejected: "var(--status-rejected)",
  }[tone];

  return (
    <div
      className="w-full h-1.5 overflow-hidden rounded-xs"
      style={{ backgroundColor: "var(--bg-sand-deep)" }}
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-label={label ?? "Score progress"}
    >
      <div
        className="h-full origin-left"
        style={{
          backgroundColor: fillColor,
          transform: `scaleX(${ratio})`,
          transition: "transform 280ms ease",
        }}
      />
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div
      className="er-surface py-12 px-6 text-center"
      style={{ backgroundColor: "var(--bg-paper)" }}
    >
      <div className="mx-auto mb-3 inline-flex" style={{ color: "var(--ink-muted)" }}>
        <Inbox size={24} aria-hidden="true" />
      </div>
      <h3 className="text-[1.6rem] leading-tight" style={{ color: "var(--ink-primary)" }}>
        {title}
      </h3>
      <p
        className="mx-auto mt-2 max-w-md text-[14.5px]"
        style={{ color: "var(--ink-secondary)" }}
      >
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-sm px-4 py-3 text-[14px]"
      style={{
        backgroundColor: "var(--status-rejected-bg)",
        color: "var(--status-rejected)",
        border: "1px solid rgba(127, 37, 37, 0.22)",
      }}
    >
      <span className="inline-flex items-center gap-2">
        <AlertCircle size={16} aria-hidden="true" />
        {message}
      </span>
      {onRetry && (
        <button type="button" onClick={onRetry} className="er-btn-outline text-[13px] py-1 px-3">
          Retry
        </button>
      )}
    </div>
  );
}

export function LoadingRows({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading items">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="er-surface h-20 animate-pulse"
          style={{ backgroundColor: "var(--bg-sand)" }}
        />
      ))}
    </div>
  );
}
