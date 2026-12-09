import { and, asc, count, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { courses } from "@/db/schema";
import { logActivity } from "@/lib/data";
import { authorize } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { user, response } = await authorize(["admin","teacher","student"]);
  if (!user) return response;
  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim() ?? "";
  const status = searchParams.get("status") ?? "";
  const filters = [];
  if (search) filters.push(or(ilike(courses.name, `%${search}%`), ilike(courses.code, `%${search}%`), ilike(courses.instructor, `%${search}%`)));
  if (status) filters.push(eq(courses.status, status));
  const rows = await db.select().from(courses).where(filters.length ? and(...filters) : undefined).orderBy(asc(courses.id));
  const [total] = await db.select({ value: count() }).from(courses);
  return Response.json({ data: rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })), total: total?.value ?? 0 });
}

export async function POST(request: Request) {
  const { user, response } = await authorize(["admin"]);
  if (!user) return response;
  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const code = String(body.code ?? "").trim().toUpperCase();
    const instructor = String(body.instructor ?? "").trim();
    if (!name || !code || !instructor) return Response.json({ error: "Course name, code, and instructor are required." }, { status: 400 });
    const [course] = await db.insert(courses).values({
      name,
      code,
      instructor,
      instructorEmail: String(body.instructorEmail ?? "").trim() || `${instructor.toLowerCase().replace(/[^a-z]+/g, ".")}@northstar.edu`,
      color: String(body.color ?? "violet"),
      credits: Math.max(1, Number(body.credits) || 3),
      schedule: String(body.schedule ?? "").trim() || "Schedule to be announced",
      room: String(body.room ?? "").trim() || "Room TBA",
      capacity: Math.max(1, Number(body.capacity) || 40),
      enrolled: Math.max(0, Number(body.enrolled) || 0),
      status: String(body.status ?? "active"),
      description: String(body.description ?? "").trim(),
    }).returning();
    await logActivity("course", "New course created", `${course.name} (${course.code}) was added to the curriculum.`);
    return Response.json({ ...course, createdAt: course.createdAt.toISOString() }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to create course.";
    const unique = message.includes("duplicate") || message.includes("unique");
    return Response.json({ error: unique ? "A course with this code already exists." : message }, { status: unique ? 409 : 500 });
  }
}
