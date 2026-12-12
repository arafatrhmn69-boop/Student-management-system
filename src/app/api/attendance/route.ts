import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { attendance, courses, enrollments, students } from "@/db/schema";
import { logActivity } from "@/lib/data";
import { authorize } from "@/lib/session";
import { attendanceQuerySchema, attendanceCreateSchema, queryObject, readJson, validationError } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { user, response } = await authorize(["admin","teacher"]);
  if (!user) return response;
  const parsedQuery = attendanceQuerySchema.safeParse(queryObject(request.url));
  if (!parsedQuery.success) return validationError(parsedQuery.error);
  const { date = new Date().toISOString().slice(0, 10), courseId: requestedCourseId, grade } = parsedQuery.data;
  const courseId = Number(requestedCourseId || 0);
  let selectedCourseId = courseId;

  const ownedCourses =
    user.role === "teacher"
      ? (await db.select().from(courses)).filter(
          (course) =>
            course.instructorEmail.toLowerCase() === user.email.toLowerCase() ||
            course.instructor.toLowerCase() === user.name.toLowerCase(),
        )
      : null;

  if (!selectedCourseId) {
    const [firstCourse] = ownedCourses?.length
      ? ownedCourses
      : await db.select({ id: courses.id }).from(courses).orderBy(asc(courses.id)).limit(1);
    selectedCourseId = firstCourse?.id ?? 0;
  }

  if (!selectedCourseId) return Response.json({ data: [], date, courseId: 0 });

  if (ownedCourses && !ownedCourses.some((course) => course.id === selectedCourseId)) {
    return Response.json({ error: "You can only open the register for your own courses." }, { status: 403 });
  }

  const filters = [eq(students.status, "active")];
  if (grade) filters.push(eq(students.grade, grade));

  const rows = await db
    .select({
      id: students.id,
      studentId: students.studentId,
      firstName: students.firstName,
      lastName: students.lastName,
      grade: students.grade,
      section: students.section,
      avatarColor: students.avatarColor,
      attendanceId: attendance.id,
      status: attendance.status,
      note: attendance.note,
    })
    .from(students)
    .innerJoin(enrollments, and(eq(enrollments.studentId, students.id), eq(enrollments.courseId, selectedCourseId), eq(enrollments.status, "enrolled")))
    .leftJoin(
      attendance,
      and(
        eq(attendance.studentId, students.id),
        eq(attendance.courseId, selectedCourseId),
        eq(attendance.attendanceDate, date),
      ),
    )
    .where(and(...filters))
    .orderBy(asc(students.firstName));

  return Response.json({
    data: rows.map((row) => ({ ...row, status: row.status ?? "present", note: row.note ?? "" })),
    date,
    courseId: selectedCourseId,
  });
}

export async function POST(request: Request) {
  const { user, response } = await authorize(["admin","teacher"]);
  if (!user) return response;
  try {
    const parsed = attendanceCreateSchema.safeParse(await readJson(request));
    if (!parsed.success) return validationError(parsed.error);
    const { courseId, date: attendanceDate, records } = parsed.data;
    const values = records.map((record) => ({ ...record, courseId, attendanceDate }));

    if (user.role === "teacher") {
      const owned = await db.select().from(courses);
      const allowed = owned.some(
        (course) =>
          course.id === courseId &&
          (course.instructorEmail.toLowerCase() === user.email.toLowerCase() ||
            course.instructor.toLowerCase() === user.name.toLowerCase()),
      );
      if (!allowed) {
        return Response.json({ error: "You can only save attendance for your own courses." }, { status: 403 });
      }
    }

    const enrolled = await db.select({ studentId: enrollments.studentId }).from(enrollments)
      .where(and(eq(enrollments.courseId, courseId), eq(enrollments.status, "enrolled"), inArray(enrollments.studentId, values.map((value) => value.studentId))));
    if (enrolled.length !== new Set(values.map((value) => value.studentId)).size) {
      return Response.json({ error: "Attendance can only be recorded for students enrolled in this course." }, { status: 403 });
    }

    await db.insert(attendance).values(values).onConflictDoUpdate({
      target: [attendance.studentId, attendance.courseId, attendance.attendanceDate],
      set: { status: sql`excluded.status`, note: sql`excluded.note` },
    });

    const [course] = await db.select().from(courses).where(eq(courses.id, courseId)).limit(1);
    await logActivity("attendance", "Attendance saved", `${values.length} records were saved for ${course?.name ?? "course"} on ${attendanceDate}.`);
    return Response.json({ success: true, saved: values.length });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unable to save attendance." }, { status: 500 });
  }
}
