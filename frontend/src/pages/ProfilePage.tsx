import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { StatusTag } from "../components/UIPrimitives";

const MODE_OPTIONS: Array<"online" | "hybrid" | "offline"> = ["online", "hybrid", "offline"];

export function ProfilePage() {
  const { loading, user, profile, updateProfile } = useAuth();

  const [fullName, setFullName] = useState("");
  const [department, setDepartment] = useState("");
  const [degree, setDegree] = useState("");
  const [gradYear, setGradYear] = useState("");
  const [location, setLocation] = useState("");
  const [skillsText, setSkillsText] = useState("");
  const [interestsText, setInterestsText] = useState("");
  const [preferredModes, setPreferredModes] = useState<Array<"online" | "hybrid" | "offline">>([
    "online",
    "hybrid",
    "offline",
  ]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name ?? "");
    setDepartment(profile.department ?? "");
    setDegree(profile.degree ?? "");
    setGradYear(profile.graduation_year ? String(profile.graduation_year) : "");
    setLocation(profile.location ?? "");
    setSkillsText((profile.skills ?? []).join(", "));
    setInterestsText((profile.interests ?? []).join(", "));
    setPreferredModes(
      profile.preferred_modes?.length ? profile.preferred_modes : ["online", "hybrid", "offline"]
    );
  }, [profile]);

  if (loading) {
    return (
      <div className="er-container py-20 text-center" style={{ color: "var(--ink-secondary)" }}>
        Loading profile...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login?next=/profile" replace />;
  }

  function toggleMode(mode: "online" | "hybrid" | "offline") {
    setPreferredModes((prev) =>
      prev.includes(mode)
        ? prev.length > 1
          ? prev.filter((m) => m !== mode)
          : prev
        : [...prev, mode]
    );
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);

    const parsedYear = gradYear.trim() ? Number(gradYear.trim()) : null;
    if (parsedYear !== null && (Number.isNaN(parsedYear) || parsedYear < 2020 || parsedYear > 2035)) {
      setError("Graduation year must be between 2020 and 2035.");
      setSaving(false);
      return;
    }

    const res = await updateProfile({
      full_name: fullName.trim(),
      department: department.trim() || null,
      degree: degree.trim() || null,
      graduation_year: parsedYear,
      location: location.trim() || null,
      skills: skillsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      interests: interestsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      preferred_modes: preferredModes,
      onboarding_completed: true,
    });

    setSaving(false);
    if (res.error) setError(res.error);
    else setMessage("Profile and preferences saved to PostgreSQL.");
  }

  return (
    <div className="py-10 md:py-14">
      <div className="er-container max-w-3xl">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-6" style={{ borderBottom: "1px solid var(--line-subtle)" }}>
          <div>
            <p className="text-[13px] font-medium" style={{ color: "var(--ink-muted)" }}>
              Account &amp; onboarding
            </p>
            <h1 className="mt-1 text-[clamp(2rem,3.6vw,2.85rem)] leading-[1.05]">
              Profile &amp; preferences
            </h1>
          </div>
          {profile && (
            <div className="flex items-center gap-2">
              <StatusTag tone="forest">{profile.role}</StatusTag>
              <StatusTag tone={profile.is_authorized ? "verified" : "review"}>
                {profile.is_authorized ? "Authorized" : "Unverified college"}
              </StatusTag>
            </div>
          )}
        </div>

        <div className="mt-6 er-surface p-6 md:p-8" style={{ backgroundColor: "var(--bg-paper)" }}>
          <div className="mb-6 flex items-start gap-2.5 text-[13.5px] p-3.5 rounded-sm" style={{ backgroundColor: "var(--bg-sand)", color: "var(--ink-secondary)" }}>
            <ShieldCheck size={16} className="mt-0.5 shrink-0" style={{ color: "var(--bg-forest)" }} aria-hidden="true" />
            <span>
              Signed in as <strong>{user.email}</strong>. Role, college assignment, and
              authorization status are locked by PostgreSQL security triggers and cannot be
              modified from this form.
            </span>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="prof-name" className="block text-[13.5px] font-medium mb-1">
                  Full name
                </label>
                <input
                  id="prof-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="er-input"
                  required
                />
              </div>
              <div>
                <label htmlFor="prof-location" className="block text-[13.5px] font-medium mb-1">
                  City / Location
                </label>
                <input
                  id="prof-location"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Pune, Maharashtra"
                  className="er-input"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="prof-dept" className="block text-[13.5px] font-medium mb-1">
                  Department
                </label>
                <input
                  id="prof-dept"
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Computer Engineering"
                  className="er-input"
                />
              </div>
              <div>
                <label htmlFor="prof-degree" className="block text-[13.5px] font-medium mb-1">
                  Degree
                </label>
                <input
                  id="prof-degree"
                  type="text"
                  value={degree}
                  onChange={(e) => setDegree(e.target.value)}
                  placeholder="B.Tech / BCA"
                  className="er-input"
                />
              </div>
              <div>
                <label htmlFor="prof-year" className="block text-[13.5px] font-medium mb-1">
                  Graduation year
                </label>
                <input
                  id="prof-year"
                  type="number"
                  min={2020}
                  max={2035}
                  value={gradYear}
                  onChange={(e) => setGradYear(e.target.value)}
                  placeholder="2027"
                  className="er-input"
                />
              </div>
            </div>

            <div>
              <label htmlFor="prof-skills" className="block text-[13.5px] font-medium mb-1">
                Skills (comma-separated)
              </label>
              <input
                id="prof-skills"
                type="text"
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
                placeholder="React, TypeScript, Node.js, Python"
                className="er-input"
              />
            </div>

            <div>
              <label htmlFor="prof-interests" className="block text-[13.5px] font-medium mb-1">
                Interests (comma-separated)
              </label>
              <input
                id="prof-interests"
                type="text"
                value={interestsText}
                onChange={(e) => setInterestsText(e.target.value)}
                placeholder="AI Systems, Civic Tech, Accessibility"
                className="er-input"
              />
            </div>

            <div>
              <span className="block text-[13.5px] font-medium mb-2">Preferred event modes</span>
              <div className="flex flex-wrap gap-2">
                {MODE_OPTIONS.map((mode) => {
                  const active = preferredModes.includes(mode);
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => toggleMode(mode)}
                      aria-pressed={active}
                      className={active ? "er-btn-forest py-1.5 px-3.5 text-[13px]" : "er-btn-outline py-1.5 px-3.5 text-[13px]"}
                    >
                      {mode}
                    </button>
                  );
                })}
              </div>
            </div>

            {error && (
              <p role="alert" className="text-[13.5px]" style={{ color: "var(--status-rejected)" }}>
                {error}
              </p>
            )}
            {message && (
              <p className="inline-flex items-center gap-1.5 text-[13.5px]" style={{ color: "var(--status-verified)" }}>
                <CheckCircle2 size={15} aria-hidden="true" />
                {message}
              </p>
            )}

            <div className="pt-2 flex flex-wrap gap-3">
              <button type="submit" disabled={saving} className="er-btn-forest">
                {saving ? "Saving..." : "Save profile"}
              </button>
              <Link to="/discover" className="er-btn-outline">
                Browse hackathons
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
