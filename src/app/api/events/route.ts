import { asc, gte } from "drizzle-orm";
import { db } from "@/db";
import { events } from "@/db/schema";
import { logActivity } from "@/lib/data";
import { authorize } from "@/lib/session";
import { eventsQuerySchema, eventCreateSchema, queryObject, readJson, validationError } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { user, response } = await authorize(["admin","teacher","student"]);
  if (!user) return response;
  const parsedQuery = eventsQuerySchema.safeParse(queryObject(request.url));
  if (!parsedQuery.success) return validationError(parsedQuery.error);
  const upcoming = parsedQuery.data.upcoming;
  const today = new Date().toISOString().slice(0, 10);
  const rows = await db.select().from(events).where(upcoming ? gte(events.eventDate, today) : undefined).orderBy(asc(events.eventDate));
  return Response.json({ data: rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })) });
}

export async function POST(request: Request) {
  const { user, response } = await authorize(["admin"]);
  if (!user) return response;
  try {
    const parsed = eventCreateSchema.safeParse(await readJson(request));
    if (!parsed.success) return validationError(parsed.error);
    const body = parsed.data;
    const [event] = await db.insert(events).values({
      title: body.title,
      description: body.description,
      eventDate: body.eventDate,
      startTime: body.startTime,
      endTime: body.endTime,
      location: body.location,
      category: body.category,
      color: body.color,
    }).returning();
    await logActivity("event", "New event published", `${event.title} was added to the school calendar.`);
    return Response.json({ ...event, createdAt: event.createdAt.toISOString() }, { status: 201 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unable to create event." }, { status: 500 });
  }
}
