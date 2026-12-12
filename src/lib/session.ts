import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/session-config";
import type { SessionUser } from "@/lib/roles";

export { SESSION_COOKIE };

const API_BASE =
  (process.env.API_URL_INTERNAL || process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

type SessionResponse = { user: SessionUser | null };

/**
 * Read the current Laravel Sanctum token from the cookie and resolve the session user.
 * Server components/pages use this as the single source of truth for auth.
 */
export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  try {
    const response = await fetch(`${API_BASE}/api/auth/session`, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

    if (!response.ok) return null;
    const data = (await response.json()) as SessionResponse;
    return data.user ?? null;
  } catch {
    return null;
  }
}

/**
 * Read the raw bearer token (for server-side API calls that need it).
 */
export async function getSessionToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(SESSION_COOKIE)?.value ?? null;
}
