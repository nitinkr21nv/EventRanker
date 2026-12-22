import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";
import { useDemoState } from "../context/DemoStateContext";
import type { UserRole } from "../data/demoData";

function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="py-12 md:py-20">
      <div className="er-container">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-stretch">
          <div
            className="lg:col-span-5 rounded-md p-8 md:p-10 flex flex-col justify-between"
            style={{ backgroundColor: "var(--bg-forest)", color: "var(--ink-on-forest)" }}
          >
            <ShieldCheck size={24} style={{ color: "var(--accent-lime)" }} aria-hidden="true" />
            <h1 className="mt-5 text-[clamp(2.2rem,3.6vw,3rem)] leading-[1.06]" style={{ color: "var(--ink-on-forest)" }}>
              {title}
            </h1>
            <p className="mt-3 text-[15px] leading-[1.6]" style={{ color: "var(--ink-on-forest-muted)" }}>
              {subtitle}
            </p>
            <div
              className="mt-8 pt-6 text-[13.5px] space-y-2"
              style={{
                borderTop: "1px solid var(--line-forest)",
                color: "var(--ink-on-forest-muted)",
              }}
            >
              <p>Supabase RLS protects every student, college, and admin table.</p>
              <p>
                Live Supabase Auth connects in Phase 3; buttons below switch local demo role
                previews only.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="er-surface p-7 md:p-10" style={{ backgroundColor: "var(--bg-paper)" }}>
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { signInDemo } = useDemoState();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [role, setRole] = useState<UserRole>("student");
  const [error, setError] = useState("");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setError("");
    signInDemo(role, undefined, email);
    navigate(role === "student" ? "/student" : role === "college_admin" ? "/college" : "/admin");
  }

  function quickEnter(target: UserRole) {
    signInDemo(target);
    navigate(
      target === "student" ? "/student" : target === "college_admin" ? "/college" : "/admin"
    );
  }

  return (
    <AuthShell
      title="Welcome back."
      subtitle="Sign in to track verified hackathons, team posts, duty-leave approvals, and private certificates."
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="login-email" className="block text-[13.5px] font-medium mb-1.5">
            Institutional email
          </label>
          <input
            id="login-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@college.edu"
            className="er-input"
            autoComplete="email"
          />
        </div>

        <div>
          <label htmlFor="login-password" className="block text-[13.5px] font-medium mb-1.5">
            Password
          </label>
          <div className="relative">
            <input
              id="login-password"
              type={showPw ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="er-input pr-11"
              autoComplete="current-password"
            />
            <button
              type="button"
              onClick={() => setShowPw((s) => !s)}
              aria-label={showPw ? "Hide password" : "Show password"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 bg-transparent border-0 cursor-pointer"
              style={{ color: "var(--ink-muted)" }}
            >
              {showPw ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="login-role" className="block text-[13.5px] font-medium mb-1.5">
            Preview role (local demo mode)
          </label>
          <select
            id="login-role"
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
            className="er-input"
          >
            <option value="student">Student</option>
            <option value="college_admin">College Admin</option>
            <option value="platform_admin">Platform Admin</option>
          </select>
        </div>

        {error && (
          <p role="alert" className="text-[13.5px]" style={{ color: "var(--status-rejected)" }}>
            {error}
          </p>
        )}

        <button type="submit" className="er-btn-forest w-full">
          Continue to workspace (demo)
        </button>
      </form>

      <div className="mt-7 pt-6" style={{ borderTop: "1px solid var(--line-subtle)" }}>
        <p className="text-[13px] font-medium mb-3" style={{ color: "var(--ink-muted)" }}>
          Quick demo preview (no credentials sent):
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => quickEnter("student")} className="er-btn-outline text-[13px] py-1.5 px-3">
            Student
          </button>
          <button type="button" onClick={() => quickEnter("college_admin")} className="er-btn-outline text-[13px] py-1.5 px-3">
            College Admin
          </button>
          <button type="button" onClick={() => quickEnter("platform_admin")} className="er-btn-outline text-[13px] py-1.5 px-3">
            Platform Admin
          </button>
        </div>
      </div>

      <p className="mt-6 text-[14px]" style={{ color: "var(--ink-secondary)" }}>
        New to EventRanker?{" "}
        <Link to="/register" className="font-semibold underline" style={{ color: "var(--bg-forest)" }}>
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { signInDemo } = useDemoState();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [college, setCollege] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError("Enter your full name.");
      return;
    }
    if (!email.includes("@")) {
      setError("Enter a valid institutional email.");
      return;
    }
    if (password.length < 8) {
      setError("Use at least 8 characters for your password.");
      return;
    }
    setError("");
    signInDemo("student", name, email);
    navigate("/student");
  }

  return (
    <AuthShell
      title="Create your ledger."
      subtitle="Start with a student profile to receive relevant hackathon matches and keep permanent participation records."
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="reg-name" className="block text-[13.5px] font-medium mb-1.5">
              Full name
            </label>
            <input
              id="reg-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ananya Verma"
              className="er-input"
              autoComplete="name"
            />
          </div>
          <div>
            <label htmlFor="reg-college" className="block text-[13.5px] font-medium mb-1.5">
              College / Institute
            </label>
            <input
              id="reg-college"
              type="text"
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              placeholder="Your institute name"
              className="er-input"
            />
          </div>
        </div>

        <div>
          <label htmlFor="reg-email" className="block text-[13.5px] font-medium mb-1.5">
            Email address
          </label>
          <input
            id="reg-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@college.edu"
            className="er-input"
            autoComplete="email"
          />
        </div>

        <div>
          <label htmlFor="reg-password" className="block text-[13.5px] font-medium mb-1.5">
            Password
          </label>
          <input
            id="reg-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            className="er-input"
            autoComplete="new-password"
          />
        </div>

        {error && (
          <p role="alert" className="text-[13.5px]" style={{ color: "var(--status-rejected)" }}>
            {error}
          </p>
        )}

        <button type="submit" className="er-btn-forest w-full">
          Create student profile (demo preview)
        </button>
      </form>

      <p className="mt-6 text-[14px]" style={{ color: "var(--ink-secondary)" }}>
        Already have an account?{" "}
        <Link to="/login" className="font-semibold underline" style={{ color: "var(--bg-forest)" }}>
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}
