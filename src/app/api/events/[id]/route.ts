import { eq } from "drizzle-orm";
import { db } from "@/db";
import { events } from "@/db/schema";
import { logActivity } from "@/lib/data";
import { authorize } from "@/lib/session";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  const { user, response } = await authorize(["admin"]);
  if (!user) return response;
  try {
    const { id } = await params;
    const body = await request.json();
    const updates: Record<string, unknown> = {};
    ["title", "description", "eventDate", "startTime", "endTime", "location", "category", "color"].forEach((field) => {
      if (body[field] !== undefined) updates[field] = String(body[field]).trim();
    });
    if (!Object.keys(updates).length) return Response.json({ error: "No changes provided." }, { status: 400 });
    const [event] = await db.update(events).set(updates).where(eq(events.id, Number(id))).returning();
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
  const { id } = await params;
  const [event] = await db.delete(events).where(eq(events.id, Number(id))).returning();
  if (!event) return Response.json({ error: "Event not found." }, { status: 404 });
  await logActivity("event", "Event removed", `${event.title} was removed from the calendar.`);
  return Response.json({ success: true });
}
