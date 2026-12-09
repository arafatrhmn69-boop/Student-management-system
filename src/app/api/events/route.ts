import { asc, gte } from "drizzle-orm";
import { db } from "@/db";
import { events } from "@/db/schema";
import { logActivity } from "@/lib/data";
import { authorize } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { user, response } = await authorize(["admin","teacher","student"]);
  if (!user) return response;
  const { searchParams } = new URL(request.url);
  const upcoming = searchParams.get("upcoming");
  const today = new Date().toISOString().slice(0, 10);
  const rows = await db.select().from(events).where(upcoming ? gte(events.eventDate, today) : undefined).orderBy(asc(events.eventDate));
  return Response.json({ data: rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })) });
}

export async function POST(request: Request) {
  const { user, response } = await authorize(["admin"]);
  if (!user) return response;
  try {
    const body = await request.json();
    const title = String(body.title ?? "").trim();
    const eventDate = String(body.eventDate ?? "");
    if (!title || !eventDate) return Response.json({ error: "Event title and date are required." }, { status: 400 });
    const [event] = await db.insert(events).values({
      title,
      description: String(body.description ?? "").trim(),
      eventDate,
      startTime: String(body.startTime ?? "09:00"),
      endTime: String(body.endTime ?? "10:00"),
      location: String(body.location ?? "").trim() || "Location TBA",
      category: String(body.category ?? "Academic"),
      color: String(body.color ?? "violet"),
    }).returning();
    await logActivity("event", "New event published", `${event.title} was added to the school calendar.`);
    return Response.json({ ...event, createdAt: event.createdAt.toISOString() }, { status: 201 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unable to create event." }, { status: 500 });
  }
}
