import { eq } from "drizzle-orm";
import { db } from "@/db";
import { events } from "@/db/schema";
import { logActivity } from "@/lib/data";
import { authorize } from "@/lib/session";
import { eventUpdateSchema, idParamSchema, readJson, validationError } from "@/lib/validation";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  const { user, response } = await authorize(["admin"]);
  if (!user) return response;
  try {
    const parsedId = idParamSchema.safeParse((await params).id);
    if (!parsedId.success) return Response.json({ error: "Event not found." }, { status: 404 });
    const parsed = eventUpdateSchema.safeParse(await readJson(request));
    if (!parsed.success) return validationError(parsed.error);
    const id = parsedId.data;
    const updates = parsed.data;
    const current = (await db.select().from(events).where(eq(events.id, id)).limit(1))[0];
    if (!current) return Response.json({ error: "Event not found." }, { status: 404 });
    const startTime = updates.startTime ?? current.startTime;
    const endTime = updates.endTime ?? current.endTime;
    if (startTime >= endTime) return Response.json({ error: "End time must be after start time." }, { status: 400 });
    const [event] = await db.update(events).set(updates).where(eq(events.id, id)).returning();
    if (!event) return Response.json({ error: "Event not found." }, { status: 404 });
    await logActivity("event", "Event updated", `${event.title} details were updated.`);
    return Response.json({ ...event, createdAt: event.createdAt.toISOString() });
  } catch {
    return Response.json({ error: "Unable to update event." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  const { user, response } = await authorize(["admin"]);
  if (!user) return response;
  const parsedId = idParamSchema.safeParse((await params).id);
  if (!parsedId.success) return Response.json({ error: "Event not found." }, { status: 404 });
  const [event] = await db.delete(events).where(eq(events.id, parsedId.data)).returning();
  if (!event) return Response.json({ error: "Event not found." }, { status: 404 });
  await logActivity("event", "Event removed", `${event.title} was removed from the calendar.`);
  return Response.json({ success: true });
}
