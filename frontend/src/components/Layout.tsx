import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useDemoState } from "../context/DemoStateContext";

const NAV_LINKS = [
  { to: "/discover", label: "Discover" },
  { to: "/student", label: "Student" },
  { to: "/organizer", label: "Organizer" },
  { to: "/college", label: "College" },
  { to: "/admin", label: "Admin" },
];

export function Layout({ children }: { children: ReactNode }) {
  const { user, profile, signOut } = useAuth();
  const { session, signOutDemo } = useDemoState();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const isLanding = false; // Unified warm-ivory editorial header blends seamlessly with the 3D studio hero

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: "var(--bg-ivory)" }}>
      <a href="#main-content" className="er-skip-link">
        Skip to main content
      </a>

      {/* Honest demo banner */}
      <div
        className="relative z-30 text-[12.5px] py-1.5"
        style={{
          backgroundColor: "var(--bg-forest-deep)",
          color: "var(--ink-on-forest-muted)",
          borderBottom: "1px solid var(--line-forest)",
        }}
      >
        <div className="er-container flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <span>
            Offline demo preview — event listings and dashboard records are clearly labeled demo
            fixtures (<code className="er-mono">is_demo = true</code>).
          </span>
          <span className="er-mono text-[11.5px]" style={{ color: "var(--accent-lime)" }}>
            Tavily / Gemini manual-only · 0 calls on page load
          </span>
        </div>
      </div>

      {/* Header */}
      <header
        className="relative z-30"
        style={{
          backgroundColor: isLanding ? "var(--bg-forest)" : "var(--bg-paper)",
          color: isLanding ? "var(--ink-on-forest)" : "var(--ink-primary)",
          borderBottom: isLanding
            ? "1px solid var(--line-forest)"
            : "1px solid var(--line-subtle)",
        }}
      >
        <div className="er-container flex items-center justify-between py-4">
          <Link
            to="/"
            className={`inline-flex items-center gap-2.5 text-[16px] font-semibold tracking-tight ${
              isLanding ? "er-on-forest" : ""
            }`}
            style={{
              color: isLanding ? "var(--ink-on-forest)" : "var(--ink-primary)",
              textDecoration: "none",
            }}
          >
            <span
              className="inline-block h-2.5 w-2.5 rounded-xs"
              style={{ backgroundColor: isLanding ? "var(--accent-lime)" : "var(--bg-forest)" }}
              aria-hidden="true"
            />
            EventRanker
          </Link>

          <nav className="hidden md:flex items-center gap-7" aria-label="Main navigation">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={`text-[14px] font-medium ${isLanding ? "er-on-forest" : ""}`}
                style={({ isActive }) => ({
                  textDecoration: "none",
                  color: isLanding
                    ? isActive
                      ? "var(--accent-lime)"
                      : "var(--ink-on-forest-muted)"
                    : isActive
                      ? "var(--bg-forest)"
                      : "var(--ink-secondary)",
                  borderBottom: isActive
                    ? `2px solid ${isLanding ? "var(--accent-lime)" : "var(--bg-forest)"}`
                    : "2px solid transparent",
                  paddingBottom: "2px",
                })}
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-3">
            {user ? (
              <>
                <Link
                  to="/profile"
                  className="text-[13.5px] font-medium underline"
                  style={{ color: "var(--bg-forest)", textUnderlineOffset: "3px" }}
                >
                  {profile?.full_name || user.email}
                </Link>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="er-btn-outline py-1.5 px-3 text-[13px]"
                >
                  Sign out
                </button>
              </>
            ) : session ? (
              <>
                <span
                  className="text-[13px]"
                  style={{
                    color: isLanding ? "var(--ink-on-forest-muted)" : "var(--ink-secondary)",
                  }}
                >
                  {session.name}
                </span>
                <button
                  type="button"
                  onClick={signOutDemo}
                  className={
                    isLanding
                      ? "er-btn-outline-forest er-on-forest py-1.5 px-3 text-[13px]"
                      : "er-btn-outline py-1.5 px-3 text-[13px]"
                  }
                >
                  Exit demo
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className={`text-[14px] font-medium px-2 py-1 ${
                    isLanding ? "er-on-forest" : ""
                  }`}
                  style={{
                    color: isLanding ? "var(--ink-on-forest)" : "var(--ink-primary)",
                    textDecoration: "none",
                  }}
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  className={
                    isLanding
                      ? "er-btn-primary er-on-forest py-2 px-4 text-[13.5px]"
                      : "er-btn-forest py-2 px-4 text-[13.5px]"
                  }
                >
                  Create account
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className={`md:hidden inline-flex items-center justify-center p-2 rounded-sm ${
              isLanding ? "er-on-forest" : ""
            }`}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
            style={{
              color: isLanding ? "var(--ink-on-forest)" : "var(--ink-primary)",
              border: `1px solid ${isLanding ? "var(--line-forest)" : "var(--line-subtle)"}`,
              background: "transparent",
            }}
          >
            {menuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
          </button>
        </div>

        {menuOpen && (
          <div
            className="md:hidden px-5 pb-5 pt-2"
            style={{
              borderTop: `1px solid ${isLanding ? "var(--line-forest)" : "var(--line-subtle)"}`,
            }}
          >
            <nav className="flex flex-col gap-3" aria-label="Mobile navigation">
              {NAV_LINKS.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  className="py-1.5 text-[15px] font-medium"
                  style={({ isActive }) => ({
                    textDecoration: "none",
                    color: isLanding
                      ? isActive
                        ? "var(--accent-lime)"
                        : "var(--ink-on-forest)"
                      : isActive
                        ? "var(--bg-forest)"
                        : "var(--ink-primary)",
                  })}
                >
                  {link.label}
                </NavLink>
              ))}
              <div
                className="pt-3 mt-1 flex flex-wrap gap-3"
                style={{
                  borderTop: `1px solid ${isLanding ? "var(--line-forest)" : "var(--line-subtle)"}`,
                }}
              >
                {session ? (
                  <button
                    type="button"
                    onClick={signOutDemo}
                    className={isLanding ? "er-btn-outline-forest" : "er-btn-outline"}
                  >
                    Sign out ({session.role.replace("_", " ")})
                  </button>
                ) : (
                  <>
                    <Link
                      to="/login"
                      className={isLanding ? "er-btn-outline-forest" : "er-btn-outline"}
                    >
                      Log in
                    </Link>
                    <Link
                      to="/register"
                      className={isLanding ? "er-btn-primary" : "er-btn-forest"}
                    >
                      Create account
                    </Link>
                  </>
                )}
              </div>
            </nav>
          </div>
        )}
      </header>

      <main id="main-content" className="flex-1">
        {children}
      </main>

      <footer
        className="relative z-30 py-10 mt-auto"
        style={{
          backgroundColor: "var(--bg-ivory)",
          borderTop: "1px solid var(--line-subtle)",
          color: "var(--ink-muted)",
        }}
      >
        <div className="er-container flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[15px] font-semibold" style={{ color: "var(--ink-primary)" }}>
              EventRanker
            </p>
            <p className="mt-1 max-w-md text-[13.5px]" style={{ color: "var(--ink-secondary)" }}>
              40-day OJT project — verified hackathon discovery, student opportunity matching, and
              college participation records.
            </p>
          </div>
          <div className="flex flex-wrap gap-6 text-[13.5px]">
            <Link to="/discover" style={{ color: "var(--ink-secondary)", textDecoration: "none" }}>
              Discover
            </Link>
            <Link to="/student" style={{ color: "var(--ink-secondary)", textDecoration: "none" }}>
              Student workspace
            </Link>
            <Link to="/college" style={{ color: "var(--ink-secondary)", textDecoration: "none" }}>
              College portal
            </Link>
            <Link to="/admin" style={{ color: "var(--ink-secondary)", textDecoration: "none" }}>
              Admin queue
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
