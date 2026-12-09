import { eq } from "drizzle-orm";
import { db } from "@/db";
import { authUsers } from "@/db/schema";
import { verifyPassword } from "@/lib/password";
import { ensureSeed } from "@/db/seed";
import { isRole, roleLabel, type Role } from "@/lib/roles";
import { startSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: { email?: unknown; password?: unknown; role?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const requestedRole: Role | null = isRole(body.role) ? body.role : null;

  if (!email || !password) {
    return Response.json({ error: "Enter your email and password to continue." }, { status: 400 });
  }

  try {
    await ensureSeed();
    const [account] = await db
      .select()
      .from(authUsers)
      .where(eq(authUsers.email, email))
      .limit(1);

    const valid = account ? await verifyPassword(password, account.passwordHash) : false;
    if (!account || !valid) {
      return Response.json({ error: "That email and password combination is not recognised." }, { status: 401 });
    }
    if (account.status !== "active") {
      return Response.json({ error: "This account has been deactivated. Contact your administrator." }, { status: 403 });
    }
    const role = isRole(account.role) ? account.role : "student";
    if (requestedRole && requestedRole !== role) {
      return Response.json(
        { error: `This account belongs to the ${roleLabel(role)} role. Select the ${roleLabel(role)} tab and try again.` },
        { status: 403 },
      );
    }

    const user = {
      id: account.id,
      name: account.name,
      email: account.email,
      role,
      title: account.title,
      avatarColor: account.avatarColor,
      studentId: account.studentId,
    };

    await startSession(user);
    await db.update(authUsers).set({ lastLoginAt: new Date() }).where(eq(authUsers.id, account.id));

    return Response.json({ user });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Unable to sign in right now." },
      { status: 500 },
    );
  }
}
