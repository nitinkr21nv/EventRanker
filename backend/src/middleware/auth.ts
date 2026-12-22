import type { NextFunction, Request, Response } from "express";
import { env, integrationStatus } from "../config/env.js";
import { fetchWithTimeout } from "../utils/safeFetch.js";

export type AppRole = "student" | "college_admin" | "organizer" | "platform_admin";

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: AppRole;
  collegeId: string | null;
  accessToken: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

/**
 * Verifies a Supabase Auth Bearer JWT via /auth/v1/user and loads role/college_id
 * from public.profiles. Fails closed (401/503) whenever auth is missing or invalid.
 */
export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!integrationStatus.supabaseConfigured) {
    res.status(503).json({
      error: "auth_unconfigured",
      message: "Supabase authentication is not configured on this server.",
      requestId: req.requestId,
    });
    return;
  }

  const header = req.header("authorization");
  if (!header || !header.startsWith("Bearer ")) {
    res.status(401).json({
      error: "unauthorized",
      message: "Missing Bearer authorization token.",
      requestId: req.requestId,
    });
    return;
  }

  const token = header.slice(7).trim();
  if (!token) {
    res.status(401).json({
      error: "unauthorized",
      message: "Empty authorization token.",
      requestId: req.requestId,
    });
    return;
  }

  try {
    const authRes = await fetchWithTimeout(
      `${env.SUPABASE_URL}/auth/v1/user`,
      {
        headers: {
          apikey: env.SUPABASE_ANON_KEY,
          Authorization: `Bearer ${token}`,
        },
      },
      8_000
    );

    if (!authRes.ok) {
      res.status(401).json({
        error: "invalid_token",
        message: "Invalid or expired session token.",
        requestId: req.requestId,
      });
      return;
    }

    const authUser = (await authRes.json()) as { id?: string; email?: string };
    if (!authUser.id || !authUser.email) {
      res.status(401).json({
        error: "invalid_token",
        message: "Authenticated user payload incomplete.",
        requestId: req.requestId,
      });
      return;
    }

    const profileRes = await fetchWithTimeout(
      `${env.SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(
        authUser.id
      )}&select=role,college_id&limit=1`,
      {
        headers: {
          apikey: env.SUPABASE_ANON_KEY,
          Authorization: `Bearer ${token}`,
        },
      },
      8_000
    );

    if (!profileRes.ok) {
      res.status(403).json({
        error: "profile_unavailable",
        message: "Unable to resolve user role profile.",
        requestId: req.requestId,
      });
      return;
    }

    const rows = (await profileRes.json()) as Array<{
      role?: AppRole;
      college_id?: string | null;
    }>;
    const profile = rows[0];
    if (!profile?.role) {
      res.status(403).json({
        error: "profile_missing",
        message: "User profile has not been provisioned.",
        requestId: req.requestId,
      });
      return;
    }

    req.user = {
      id: authUser.id,
      email: authUser.email,
      role: profile.role,
      collegeId: profile.college_id ?? null,
      accessToken: token,
    };
    next();
  } catch {
    res.status(502).json({
      error: "auth_upstream_error",
      message: "Failed to verify session with Supabase Auth.",
      requestId: req.requestId,
    });
  }
}

export function requireRole(...allowed: AppRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        error: "unauthorized",
        message: "Authentication required.",
        requestId: req.requestId,
      });
      return;
    }

    if (!allowed.includes(req.user.role)) {
      res.status(403).json({
        error: "forbidden",
        message: "Insufficient role permissions for this resource.",
        requestId: req.requestId,
      });
      return;
    }

    next();
  };
}
