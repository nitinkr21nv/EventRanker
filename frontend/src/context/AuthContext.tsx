import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

export type AuthRole = "student" | "college_admin" | "organizer" | "platform_admin";

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: AuthRole;
  college_id: string | null;
  student_identifier: string | null;
  department: string | null;
  degree: string | null;
  graduation_year: number | null;
  location: string | null;
  skills: string[];
  interests: string[];
  preferred_modes: Array<"online" | "offline" | "hybrid">;
  is_authorized: boolean;
  onboarding_completed?: boolean;
}

export interface ProfileUpdateInput {
  full_name?: string;
  student_identifier?: string | null;
  department?: string | null;
  degree?: string | null;
  graduation_year?: number | null;
  location?: string | null;
  skills?: string[];
  interests?: string[];
  preferred_modes?: Array<"online" | "offline" | "hybrid">;
  onboarding_completed?: boolean;
}

interface AuthContextValue {
  configured: boolean;
  loading: boolean;
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (
    email: string,
    password: string,
    fullName: string
  ) => Promise<{ error: string | null; needsEmailVerification: boolean }>;
  resendConfirmation: (email: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<{ error: string | null }>;
  updatePassword: (password: string) => Promise<{ error: string | null }>;
  refreshProfile: () => Promise<void>;
  updateProfile: (input: ProfileUpdateInput) => Promise<{ error: string | null }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "";
const PRODUCTION_ORIGIN = "https://eventranker.vercel.app";

/**
 * Resolves the canonical origin for Supabase Auth email & recovery redirects.
 * Never returns localhost in production builds.
 */
function getAuthRedirectOrigin(): string {
  const configured = (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/$/, "");
  if (configured) return configured;
  if (typeof window !== "undefined" && window.location?.origin) {
    if (import.meta.env.PROD && /localhost|127\.0\.0\.1/i.test(window.location.origin)) {
      return PRODUCTION_ORIGIN;
    }
    return window.location.origin;
  }
  return PRODUCTION_ORIGIN;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const loadProfile = useCallback(async (activeSession: Session | null) => {
    if (!activeSession || !supabase) {
      setProfile(null);
      return;
    }

    const { data, error } = await supabase
      .from("profiles")
      .select(
        "id,email,full_name,role,college_id,student_identifier,department,degree,graduation_year,location,skills,interests,preferred_modes,is_authorized"
      )
      .eq("id", activeSession.user.id)
      .maybeSingle();

    if (!error && data) {
      setProfile(data as UserProfile);
      return;
    }

    // Fallback: ask backend /api/v1/auth/me if configured.
    if (API_BASE) {
      try {
        const res = await fetch(`${API_BASE}/api/v1/auth/me`, {
          headers: { Authorization: `Bearer ${activeSession.access_token}` },
        });
        if (res.ok) {
          const json = (await res.json()) as { profile?: UserProfile | null };
          setProfile(json.profile ?? null);
          return;
        }
      } catch {
        // Leave profile null; UI will prompt user to complete setup or check migration.
      }
    }

    setProfile(null);
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let active = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      setSession(data.session);
      await loadProfile(data.session);
      if (active) setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      void loadProfile(nextSession);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) return { error: "Supabase Auth is not configured." };
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ? error.message : null };
  }, []);

  const signUp = useCallback(async (email: string, password: string, fullName: string) => {
    if (!supabase) return { error: "Supabase Auth is not configured.", needsEmailVerification: false };
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName.trim() },
        emailRedirectTo: `${getAuthRedirectOrigin()}/auth/callback`,
      },
    });
    if (error) return { error: error.message, needsEmailVerification: false };
    return {
      error: null,
      needsEmailVerification: Boolean(data.user && !data.session),
    };
  }, []);

  const resendConfirmation = useCallback(async (email: string) => {
    if (!supabase) return { error: "Supabase Auth is not configured." };
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: {
        emailRedirectTo: `${getAuthRedirectOrigin()}/auth/callback`,
      },
    });
    return { error: error ? error.message : null };
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setProfile(null);
    setSession(null);
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    if (!supabase) return { error: "Supabase Auth is not configured." };
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${getAuthRedirectOrigin()}/reset-password`,
    });
    return { error: error ? error.message : null };
  }, []);

  const updatePassword = useCallback(async (password: string) => {
    if (!supabase) return { error: "Supabase Auth is not configured." };
    const { error } = await supabase.auth.updateUser({ password });
    return { error: error ? error.message : null };
  }, []);

  const refreshProfile = useCallback(async () => {
    await loadProfile(session);
  }, [loadProfile, session]);

  const updateProfile = useCallback(
    async (input: ProfileUpdateInput) => {
      if (!session) return { error: "Sign in required to update your profile." };

      // Prefer backend API endpoint so Zod strips sensitive fields cleanly.
      if (API_BASE) {
        try {
          const res = await fetch(`${API_BASE}/api/v1/profile`, {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${session.access_token}`,
            },
            body: JSON.stringify(input),
          });
          if (res.ok) {
            const json = (await res.json()) as { profile?: UserProfile | null };
            if (json.profile) setProfile(json.profile);
            return { error: null };
          }
        } catch {
          // Fall through to direct RLS-enforced Supabase update if API sleeps/unreachable.
        }
      }

      if (!supabase) return { error: "Profile service unavailable." };
      const { onboarding_completed: _omit, ...safeColumns } = input;
      const { data, error } = await supabase
        .from("profiles")
        .update(safeColumns)
        .eq("id", session.user.id)
        .select(
          "id,email,full_name,role,college_id,student_identifier,department,degree,graduation_year,location,skills,interests,preferred_modes,is_authorized"
        )
        .single();

      if (error) return { error: error.message };
      setProfile(data as UserProfile);
      return { error: null };
    },
    [session]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      configured: isSupabaseConfigured,
      loading,
      session,
      user: session?.user ?? null,
      profile,
      signIn,
      signUp,
      resendConfirmation,
      signOut,
      sendPasswordReset,
      updatePassword,
      refreshProfile,
      updateProfile,
    }),
    [
      loading,
      session,
      profile,
      signIn,
      signUp,
      resendConfirmation,
      signOut,
      sendPasswordReset,
      updatePassword,
      refreshProfile,
      updateProfile,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
