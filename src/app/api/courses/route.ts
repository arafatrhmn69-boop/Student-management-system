import { and, asc, count, eq, ilike, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import { courses, enrollments } from "@/db/schema";
import { logActivity } from "@/lib/data";
import { authorize } from "@/lib/session";
import { courseQuerySchema, courseCreateSchema, queryObject, readJson, validationError } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { user, response } = await authorize(["admin","teacher","student"]);
  if (!user) return response;
  const parsedQuery = courseQuerySchema.safeParse(queryObject(request.url));
  if (!parsedQuery.success) return validationError(parsedQuery.error);
  const { search, status } = parsedQuery.data;
  const filters = [];
  if (search) filters.push(or(ilike(courses.name, `%${search}%`), ilike(courses.code, `%${search}%`), ilike(courses.instructor, `%${search}%`)));
  if (status) filters.push(eq(courses.status, status));
  if (user.role === "teacher") {
    filters.push(or(eq(courses.instructorEmail, user.email), eq(courses.instructor, user.name))!);
  } else if (user.role === "student") {
    if (!user.studentId) return Response.json({ data: [], total: 0 });
    const enrolled = await db.select({ courseId: enrollments.courseId }).from(enrollments).where(and(eq(enrollments.studentId, user.studentId), eq(enrollments.status, "enrolled")));
    const ids = enrolled.map((row) => row.courseId);
    if (!ids.length) return Response.json({ data: [], total: 0 });
    filters.push(inArray(courses.id, ids));
  }
  const where = filters.length ? and(...filters) : undefined;
  const [rows, totals, enrollmentCounts] = await Promise.all([
    db.select().from(courses).where(where).orderBy(asc(courses.id)),
    db.select({ value: count() }).from(courses).where(where),
    db.select({ courseId: enrollments.courseId, value: count() }).from(enrollments)
      .where(eq(enrollments.status, "enrolled")).groupBy(enrollments.courseId),
  ]);
  const countsByCourse = new Map(enrollmentCounts.map((row) => [row.courseId, row.value]));
  return Response.json({
    data: rows.map((row) => ({ ...row, enrolled: countsByCourse.get(row.id) ?? 0, createdAt: row.createdAt.toISOString() })),
    total: totals[0]?.value ?? 0,
  });
}

export async function POST(request: Request) {
  const { user, response } = await authorize(["admin"]);
  if (!user) return response;
  try {
    const parsed = courseCreateSchema.safeParse(await readJson(request));
    if (!parsed.success) return validationError(parsed.error);
    const body = parsed.data;
    const { name, code, instructor } = body;
    const [course] = await db.insert(courses).values({
      name,
      code,
      instructor,
      instructorEmail: body.instructorEmail || `${instructor.toLowerCase().replace(/[^a-z]+/g, ".")}@northstar.edu`,
      color: body.color,
      credits: body.credits,
      schedule: body.schedule,
      room: body.room,
      capacity: body.capacity,
      status: body.status,
      description: body.description,
    }).returning();
    await logActivity("course", "New course created", `${course.name} (${course.code}) was added to the curriculum.`);
    return Response.json({ ...course, createdAt: course.createdAt.toISOString() }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to create course.";
    const unique = message.includes("duplicate") || message.includes("unique");
    return Response.json({ error: unique ? "A course with this code already exists." : message }, { status: unique ? 409 : 500 });
  }
}
