import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { attendance, courses, students } from "@/db/schema";
import { logActivity } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const date = searchParams.get("date") || new Date().toISOString().slice(0, 10);
  const courseId = Number(searchParams.get("courseId"));
  const grade = searchParams.get("grade") || "";
  let selectedCourseId = courseId;

  if (!selectedCourseId) {
    const [firstCourse] = await db.select({ id: courses.id }).from(courses).orderBy(asc(courses.id)).limit(1);
    selectedCourseId = firstCourse?.id ?? 0;
  }

  if (!selectedCourseId) return Response.json({ data: [], date, courseId: 0 });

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
  try {
    const body = await request.json();
    const courseId = Number(body.courseId);
    const attendanceDate = String(body.date ?? "");
    const records: { studentId?: number; status?: string; note?: string }[] = Array.isArray(body.records) ? body.records : [];
    if (!courseId || !attendanceDate || records.length === 0) {
      return Response.json({ error: "Course, date, and attendance records are required." }, { status: 400 });
    }
    const validStatuses = new Set(["present", "late", "absent", "excused"]);
    const values = records
      .filter((record) => Number(record.studentId) > 0 && validStatuses.has(String(record.status)))
      .map((record) => ({
        studentId: Number(record.studentId),
        courseId,
        attendanceDate,
        status: String(record.status),
        note: String(record.note ?? ""),
      }));
    if (!values.length) return Response.json({ error: "No valid attendance records provided." }, { status: 400 });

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
