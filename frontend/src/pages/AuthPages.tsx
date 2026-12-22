import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useDemoState } from "../context/DemoStateContext";
import type { UserRole } from "../data/demoData";

function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="py-12 md:py-20">
      <div className="er-container">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-stretch">
          <div
            className="lg:col-span-5 rounded-md p-8 md:p-10 flex flex-col justify-between"
            style={{ backgroundColor: "var(--bg-forest)", color: "var(--ink-on-forest)" }}
          >
            <div>
              <ShieldCheck size={24} style={{ color: "var(--accent-lime)" }} aria-hidden="true" />
              <h1
                className="mt-5 text-[clamp(2.2rem,3.6vw,3rem)] leading-[1.06]"
                style={{ color: "var(--ink-on-forest)" }}
              >
                {title}
              </h1>
              <p
                className="mt-3 text-[15px] leading-[1.6]"
                style={{ color: "var(--ink-on-forest-muted)" }}
              >
                {subtitle}
              </p>
            </div>
            <div
              className="mt-8 pt-6 text-[13.5px] space-y-2"
              style={{
                borderTop: "1px solid var(--line-forest)",
                color: "var(--ink-on-forest-muted)",
              }}
            >
              <p>Secured by Supabase Auth &amp; PostgreSQL Row-Level Security.</p>
              <p>
                Real accounts never mix with local demo fixtures. New signups always start as{" "}
                <code className="er-mono">student</code>.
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
  const { signIn, configured } = useAuth();
  const { signInDemo } = useDemoState();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const nextPath = params.get("next");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent) {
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
    setSubmitting(true);
    const res = await signIn(email.trim(), password);
    setSubmitting(false);

    if (res.error) {
      setError(res.error);
      return;
    }
    navigate(nextPath || "/profile");
  }

  function quickEnter(target: UserRole) {
    signInDemo(target);
    const route =
      target === "student" ? "/student" : target === "college_admin" ? "/college" : "/admin";
    navigate(`${route}?demo=1`);
  }

  return (
    <AuthShell
      title="Welcome back."
      subtitle="Sign in with your Supabase account to access your profile, preferences, and role-protected workspace."
    >
      {!configured && (
        <p
          role="alert"
          className="mb-4 p-3 rounded-sm text-[13.5px]"
          style={{
            backgroundColor: "var(--status-review-bg)",
            color: "var(--status-review)",
          }}
        >
          Supabase Auth environment variables are missing. Use the local demo preview below.
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="login-email" className="block text-[13.5px] font-medium mb-1.5">
            Email address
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
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="login-password" className="text-[13.5px] font-medium">
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-[13px] underline"
              style={{ color: "var(--bg-forest)" }}
            >
              Forgot password?
            </Link>
          </div>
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

        {error && (
          <p role="alert" className="text-[13.5px]" style={{ color: "var(--status-rejected)" }}>
            {error}
          </p>
        )}

        <button type="submit" disabled={submitting || !configured} className="er-btn-forest w-full">
          {submitting ? "Signing in..." : "Sign in"}
        </button>
      </form>

      <div className="mt-7 pt-6" style={{ borderTop: "1px solid var(--line-subtle)" }}>
        <p className="text-[13px] font-medium mb-3" style={{ color: "var(--ink-muted)" }}>
          Separate offline demo preview (does not touch Supabase data):
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => quickEnter("student")}
            className="er-btn-outline text-[13px] py-1.5 px-3"
          >
            Student Demo
          </button>
          <button
            type="button"
            onClick={() => quickEnter("college_admin")}
            className="er-btn-outline text-[13px] py-1.5 px-3"
          >
            College Demo
          </button>
          <button
            type="button"
            onClick={() => quickEnter("platform_admin")}
            className="er-btn-outline text-[13px] py-1.5 px-3"
          >
            Admin Demo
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
  const { signUp, configured } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [verifyNotice, setVerifyNotice] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError("Enter your full name.");
      return;
    }
    if (!email.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Use at least 8 characters for your password.");
      return;
    }
    setError("");
    setSubmitting(true);
    const res = await signUp(email.trim(), password, name.trim());
    setSubmitting(false);

    if (res.error) {
      setError(res.error);
      return;
    }
    if (res.needsEmailVerification) {
      setVerifyNotice(true);
      return;
    }
    navigate("/profile");
  }

  return (
    <AuthShell
      title="Create your ledger."
      subtitle="Register with your email. Every new account begins as a student and can complete onboarding right after verification."
    >
      {verifyNotice ? (
        <div className="space-y-4 py-4">
          <p
            className="inline-flex items-center gap-2 font-semibold text-[15px]"
            style={{ color: "var(--status-verified)" }}
          >
            <CheckCircle2 size={18} aria-hidden="true" />
            Verification email sent
          </p>
          <p className="text-[14.5px]" style={{ color: "var(--ink-secondary)" }}>
            Check <strong>{email}</strong> and click the confirmation link to activate your
            EventRanker account, then sign in.
          </p>
          <Link to="/login" className="er-btn-forest inline-flex">
            Go to login
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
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

          <button type="submit" disabled={submitting || !configured} className="er-btn-forest w-full">
            {submitting ? "Creating account..." : "Create student account"}
          </button>
        </form>
      )}

      <p className="mt-6 text-[14px]" style={{ color: "var(--ink-secondary)" }}>
        Already have an account?{" "}
        <Link to="/login" className="font-semibold underline" style={{ color: "var(--bg-forest)" }}>
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const { sendPasswordReset, configured } = useAuth();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    setError("");
    setSubmitting(true);
    const res = await sendPasswordReset(email.trim());
    setSubmitting(false);
    if (res.error) setError(res.error);
    else setSent(true);
  }

  return (
    <AuthShell
      title="Reset password."
      subtitle="Enter your account email and Supabase will send a secure password recovery link."
    >
      {sent ? (
        <div className="space-y-4">
          <p className="font-semibold text-[15px]" style={{ color: "var(--status-verified)" }}>
            Recovery link sent
          </p>
          <p className="text-[14.5px]" style={{ color: "var(--ink-secondary)" }}>
            If an account exists for <strong>{email}</strong>, check your inbox to reset your
            password.
          </p>
          <Link to="/login" className="er-btn-forest inline-flex">
            Back to login
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="reset-email" className="block text-[13.5px] font-medium mb-1.5">
              Account email
            </label>
            <input
              id="reset-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@college.edu"
              className="er-input"
              autoComplete="email"
            />
          </div>
          {error && (
            <p role="alert" className="text-[13.5px]" style={{ color: "var(--status-rejected)" }}>
              {error}
            </p>
          )}
          <button type="submit" disabled={submitting || !configured} className="er-btn-forest w-full">
            {submitting ? "Sending..." : "Send recovery email"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const { updatePassword, configured } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      setError("Use at least 8 characters.");
      return;
    }
    setError("");
    setSubmitting(true);
    const res = await updatePassword(password);
    setSubmitting(false);
    if (res.error) setError(res.error);
    else {
      setDone(true);
      setTimeout(() => navigate("/profile"), 1200);
    }
  }

  return (
    <AuthShell
      title="Set new password."
      subtitle="Choose a strong password to complete account recovery."
    >
      {done ? (
        <p className="font-semibold text-[15px]" style={{ color: "var(--status-verified)" }}>
          Password updated. Redirecting to your profile...
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="new-password" className="block text-[13.5px] font-medium mb-1.5">
              New password
            </label>
            <input
              id="new-password"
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
          <button type="submit" disabled={submitting || !configured} className="er-btn-forest w-full">
            {submitting ? "Updating..." : "Update password"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
