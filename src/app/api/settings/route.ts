import { eq } from "drizzle-orm";
import { db } from "@/db";
import { schoolSettings } from "@/db/schema";
import { authorize } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const { user, response } = await authorize(["admin","teacher","student"]);
  if (!user) return response;
  let [settings] = await db.select().from(schoolSettings).where(eq(schoolSettings.id, 1)).limit(1);
  if (!settings) [settings] = await db.insert(schoolSettings).values({ id: 1 }).returning();
  return Response.json(settings);
}

export async function PATCH(request: Request) {
  const { user, response } = await authorize(["admin"]);
  if (!user) return response;
  try {
    const body = await request.json();
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    ["schoolName", "email", "phone", "address", "academicYear", "currency", "timezone"].forEach((field) => {
      if (body[field] !== undefined) updates[field] = String(body[field]).trim();
    });
    ["attendanceThreshold", "feeDueDay", "emailNotifications", "smsNotifications", "weeklyReports"].forEach((field) => {
      if (body[field] !== undefined) updates[field] = Number(body[field]) || 0;
    });
    const [settings] = await db.insert(schoolSettings).values({ id: 1, ...updates }).onConflictDoUpdate({ target: schoolSettings.id, set: updates }).returning();
    return Response.json(settings);
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unable to save settings." }, { status: 500 });
  }
}
