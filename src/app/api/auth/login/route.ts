import { eq } from "drizzle-orm";
import { db } from "@/db";
import { authUsers } from "@/db/schema";
import { verifyPassword } from "@/lib/password";
import { ensureSeed } from "@/db/seed";
import { isRole, roleLabel } from "@/lib/roles";
import { startSession } from "@/lib/session";
import { loginSchema, readJson, validationError } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let rawBody: unknown;
  try { rawBody = await readJson(request); } catch { return Response.json({ error: "Invalid request." }, { status: 400 }); }
  const parsed = loginSchema.safeParse(rawBody);
  if (!parsed.success) return validationError(parsed.error);
  const { email, password, role: requestedRole } = parsed.data;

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
