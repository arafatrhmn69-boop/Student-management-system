import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { isRole, type Role, type SessionUser } from "@/lib/roles";
import { hasRoleAccess } from "@/lib/access-control";
import { SESSION_COOKIE, SESSION_MAX_AGE } from "@/lib/session-config";

export { SESSION_COOKIE };

function sessionSecret() {
  return process.env.AUTH_SECRET ?? "northstar-local-session-secret";
}

type SessionPayload = SessionUser & { exp: number };

function base64UrlEncode(value: string) {
  return Buffer.from(value, "utf8").toString("base64url");
}

function sign(value: string) {
  return createHmac("sha256", sessionSecret()).update(value).digest("base64url");
}

export function createSessionToken(user: SessionUser) {
  const payload: SessionPayload = {
    ...user,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE,
  };
  const body = base64UrlEncode(JSON.stringify(payload));
  return `${body}.${sign(body)}`;
}

export function readSessionToken(token: string | undefined | null): SessionUser | null {
  if (!token) return null;
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;

  const expected = sign(body);
  const providedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (
    providedBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(providedBuffer, expectedBuffer)
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionPayload;
    if (!payload || typeof payload.exp !== "number" || payload.exp * 1000 < Date.now()) return null;
    if (!isRole(payload.role) || typeof payload.id !== "number" || typeof payload.email !== "string") {
      return null;
    }
    return {
      id: payload.id,
      name: payload.name,
      email: payload.email,
      role: payload.role,
      title: payload.title ?? "",
      avatarColor: payload.avatarColor ?? "violet",
      studentId: payload.studentId ?? null,
    };
  } catch {
    return null;
  }
}

/** Read the signed session cookie of the current request. */
export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies();
  return readSessionToken(store.get(SESSION_COOKIE)?.value);
}

export async function startSession(user: SessionUser) {
  const store = await cookies();
  store.set(SESSION_COOKIE, createSessionToken(user), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function endSession() {
  const store = await cookies();
  store.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

/** Guard for route handlers. Returns `{ user }` or `{ response }` with the correct status. */
export async function authorize(
  roles?: Role[],
): Promise<{ user: SessionUser; response: null } | { user: null; response: Response }> {
  const user = await getSession();
  if (!user) {
    return {
      user: null,
      response: Response.json({ error: "You need to sign in to continue." }, { status: 401 }),
    };
  }
  if (roles && roles.length && !hasRoleAccess(user, roles)) {
    return {
      user: null,
      response: Response.json(
        { error: "Your role does not have access to this resource." },
        { status: 403 },
      ),
    };
  }
  return { user, response: null };
}
