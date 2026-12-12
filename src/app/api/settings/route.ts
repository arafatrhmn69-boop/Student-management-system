import { eq } from "drizzle-orm";
import { db } from "@/db";
import { schoolSettings } from "@/db/schema";
import { authorize } from "@/lib/session";
import { settingsPatchSchema, readJson, validationError } from "@/lib/validation";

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
    const parsed = settingsPatchSchema.safeParse(await readJson(request));
    if (!parsed.success) return validationError(parsed.error);
    const body = parsed.data;
    const updates: Record<string, unknown> = { ...body, updatedAt: new Date() };
    const [settings] = await db.insert(schoolSettings).values({ id: 1, ...updates }).onConflictDoUpdate({ target: schoolSettings.id, set: updates }).returning();
    return Response.json(settings);
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unable to save settings." }, { status: 500 });
  }
}
