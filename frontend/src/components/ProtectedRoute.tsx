import type { ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { Lock } from "lucide-react";
import { useAuth, type AuthRole } from "../context/AuthContext";
import { useDemoState } from "../context/DemoStateContext";

interface ProtectedRouteProps {
  allowedRoles: AuthRole[];
  children: ReactNode;
}

/**
 * Enforces real Supabase Auth role protection while keeping an explicit,
 * clearly separated local demo preview mode (?demo=1 or demo switcher) intact.
 */
export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { loading, user, profile } = useAuth();
  const { session: demoSession } = useDemoState();
  const location = useLocation();
  const isDemoQuery = new URLSearchParams(location.search).get("demo") === "1";

  // Allow explicit demo preview mode without mixing into real user sessions.
  if (!user && (demoSession || isDemoQuery)) {
    return <>{children}</>;
  }

  if (loading) {
    return (
      <div className="er-container py-20 text-center" style={{ color: "var(--ink-secondary)" }}>
        Verifying session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  }

  if (!profile) {
    return (
      <div className="er-container py-16">
        <div className="max-w-lg mx-auto er-surface p-8 text-center">
          <Lock size={22} className="mx-auto" style={{ color: "var(--bg-forest)" }} aria-hidden="true" />
          <h1 className="mt-3 er-display text-[2rem] leading-tight">Profile setup required</h1>
          <p className="mt-2 text-[14.5px]" style={{ color: "var(--ink-secondary)" }}>
            Your account is authenticated, but your PostgreSQL profile row is not available yet.
            Complete onboarding or ensure migration{" "}
            <code className="er-mono">0002_auth_profiles_and_roles.sql</code> has been executed in
            Supabase.
          </p>
          <Link to="/profile" className="mt-5 er-btn-forest inline-flex">
            Open profile setup
          </Link>
        </div>
      </div>
    );
  }

  if (!allowedRoles.includes(profile.role)) {
    return (
      <div className="er-container py-16">
        <div className="max-w-lg mx-auto er-surface p-8 text-center">
          <Lock size={22} className="mx-auto" style={{ color: "var(--status-rejected)" }} aria-hidden="true" />
          <h1 className="mt-3 er-display text-[2rem] leading-tight">Access restricted</h1>
          <p className="mt-2 text-[14.5px]" style={{ color: "var(--ink-secondary)" }}>
            Your role (<code className="er-mono">{profile.role}</code>) does not have permission
            to view this workspace.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link to="/profile" className="er-btn-forest">
              My profile
            </Link>
            <Link to="/discover" className="er-btn-outline">
              Discover events
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
