import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <div className="er-container py-24 text-center">
      <p className="er-mono text-[13px]" style={{ color: "var(--ink-muted)" }}>
        404
      </p>
      <h1 className="mt-2 text-[clamp(2.4rem,5vw,4rem)] leading-[1.05]">Page not found.</h1>
      <p className="mx-auto mt-3 max-w-md text-[15px]" style={{ color: "var(--ink-secondary)" }}>
        The route you requested is not part of this EventRanker workspace.
      </p>
      <div className="mt-7 flex justify-center gap-3">
        <Link to="/" className="er-btn-forest">
          Go home
        </Link>
        <Link to="/discover" className="er-btn-outline">
          Discover events
        </Link>
      </div>
    </div>
  );
}
