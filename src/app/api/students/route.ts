import { and, count, desc, eq, ilike, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import { courses, enrollments, students } from "@/db/schema";
import { logActivity } from "@/lib/data";
import { authorize } from "@/lib/session";
import { studentQuerySchema, studentCreateSchema, queryObject, readJson, validationError } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { user, response } = await authorize(["admin","teacher","student"]);
  if (!user) return response;
  const parsedQuery = studentQuerySchema.safeParse(queryObject(request.url));
  if (!parsedQuery.success) return validationError(parsedQuery.error);
  const { search, grade, status, page, limit } = parsedQuery.data;

  const filters = [];
  if (user.role === "student") {
    if (!user.studentId) return Response.json({ data: [], total: 0, page, limit, totalPages: 0 });
    filters.push(eq(students.id, user.studentId));
  } else if (user.role === "teacher") {
    const teacherCourses = await db.select({ id: courses.id }).from(courses).where(
      or(eq(courses.instructorEmail, user.email), eq(courses.instructor, user.name)),
    );
    const courseIds = teacherCourses.map((course) => course.id);
    const roster = courseIds.length
      ? await db.select({ studentId: enrollments.studentId }).from(enrollments).where(and(inArray(enrollments.courseId, courseIds), eq(enrollments.status, "enrolled")))
      : [];
    const studentIds = [...new Set(roster.map((row) => row.studentId))];
    if (!studentIds.length) return Response.json({ data: [], total: 0, page, limit, totalPages: 0 });
    filters.push(inArray(students.id, studentIds));
  }
  if (search) {
    filters.push(
      or(
        ilike(students.firstName, `%${search}%`),
        ilike(students.lastName, `%${search}%`),
        ilike(students.email, `%${search}%`),
        ilike(students.studentId, `%${search}%`),
      ),
    );
  }
  if (grade) filters.push(eq(students.grade, grade));
  if (status) filters.push(eq(students.status, status));

  const where = filters.length ? and(...filters) : undefined;
  const [rows, totals] = await Promise.all([
    db.select().from(students).where(where).orderBy(desc(students.id)).limit(limit).offset((page - 1) * limit),
    db.select({ value: count() }).from(students).where(where),
  ]);

  const data = user.role === "teacher"
    ? rows.map(({ phone: _phone, address: _address, guardianName: _guardianName, guardianPhone: _guardianPhone, totalFees: _totalFees, paidFees: _paidFees, notes: _notes, ...student }) => ({ ...student, createdAt: student.createdAt.toISOString() }))
    : rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
  return Response.json({
    data,
    total: totals[0]?.value ?? 0,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil((totals[0]?.value ?? 0) / limit)),
  });
}

function text(value: unknown, fallback = "") {
  return typeof value === "string" ? value.trim() : fallback;
}

function number(value: unknown, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export async function POST(request: Request) {
  const { user, response } = await authorize(["admin"]);
  if (!user) return response;
  try {
    const parsed = studentCreateSchema.safeParse(await readJson(request));
    if (!parsed.success) return validationError(parsed.error);
    const body = parsed.data;
    const { firstName, lastName, email, grade } = body;

    const [totals] = await db.select({ value: count() }).from(students);
    const year = new Date().getFullYear();
    let studentId = `STU-${year}-${String((totals?.value ?? 0) + 1).padStart(3, "0")}`;
    const existing = await db.select({ id: students.id }).from(students).where(eq(students.studentId, studentId)).limit(1);
    if (existing.length) studentId = `STU-${year}-${Date.now().toString().slice(-5)}`;

    const today = new Date().toISOString().slice(0, 10);
    const [student] = await db
      .insert(students)
      .values({
        studentId,
        firstName,
        lastName,
        email,
        phone: body.phone,
        gender: body.gender,
        dateOfBirth: body.dateOfBirth,
        grade,
        section: body.section,
        status: body.status,
        address: body.address,
        guardianName: body.guardianName || `${firstName}'s guardian`,
        guardianPhone: body.guardianPhone,
        enrollmentDate: body.enrollmentDate ?? today,
        totalFees: body.totalFees,
        paidFees: body.paidFees,
        avatarColor: ["violet", "blue", "green", "amber", "rose", "cyan"][Math.floor(Math.random() * 6)],
        notes: body.notes,
      })
      .returning();

    await logActivity("student", "New student enrolled", `${firstName} ${lastName} was enrolled in ${grade}, Section ${student.section}.`);
    return Response.json({ ...student, createdAt: student.createdAt.toISOString() }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to create student.";
    const unique = message.includes("duplicate") || message.includes("unique");
    return Response.json({ error: unique ? "A student with this email or ID already exists." : message }, { status: unique ? 409 : 500 });
  }
}
