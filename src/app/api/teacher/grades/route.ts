import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { attendance, courses, enrollments, grades, students } from "@/db/schema";
import { logActivity } from "@/lib/data";
import { authorize } from "@/lib/session";

export const dynamic = "force-dynamic";

const validLetterOrNumber = (value: unknown) => Number(value);

async function teacherCourses(email: string, name: string) {
  const rows = await db.select().from(courses);
  return rows.filter(
    (course) =>
      course.instructorEmail.toLowerCase() === email.toLowerCase() ||
      course.instructor.toLowerCase() === name.toLowerCase(),
  );
}

/** Roster + recorded grades for one of the teacher's courses. */
export async function GET(request: Request) {
  const { user, response } = await authorize(["teacher", "admin"]);
  if (!user) return response;

  const { searchParams } = new URL(request.url);
  const courseId = Number(searchParams.get("courseId"));
  const term = searchParams.get("term") || "Term 1";
  const owned = await teacherCourses(user.email, user.name);
  if (courseId && !owned.some((row) => row.id === courseId)) {
    return Response.json({ error: "You can only access grades for your own courses." }, { status: 403 });
  }
  const course = owned.find((row) => row.id === courseId) ?? owned[0];
  if (!course) {
    return Response.json({ error: "You do not have any assigned courses yet." }, { status: 404 });
  }

  const [enrolledRows, enrollmentRows, gradeRows, attendanceRows] = await Promise.all([
    db.select({ id: students.id, studentId: students.studentId, firstName: students.firstName, lastName: students.lastName, email: students.email, grade: students.grade, section: students.section, avatarColor: students.avatarColor })
      .from(students).innerJoin(enrollments, and(eq(enrollments.studentId, students.id), eq(enrollments.courseId, course.id), eq(enrollments.status, "enrolled")))
      .where(eq(students.status, "active")).orderBy(asc(students.firstName)),
    db.select().from(enrollments).where(and(eq(enrollments.courseId, course.id), eq(enrollments.status, "enrolled"))),
    db.select().from(grades).where(and(eq(grades.courseId, course.id), eq(grades.term, term))),
    db.select().from(attendance).where(eq(attendance.courseId, course.id)),
  ]);

  const enrolledIds = new Set(enrollmentRows.map((row) => row.studentId));
  const roster = enrolledRows;

  const data = roster.map((student) => {
    const studentGrades = gradeRows.filter((row) => row.studentId === student.id);
    const average = studentGrades.length
      ? Math.round(
          (studentGrades.reduce((sum, row) => sum + row.score / (row.maxScore || 100), 0) /
            studentGrades.length) *
            1000,
        ) / 10
      : null;
    const studentAttendance = attendanceRows.filter((row) => row.studentId === student.id);
    const attended = studentAttendance.filter((row) => row.status === "present" || row.status === "late").length;
    return {
      id: student.id,
      studentId: student.studentId,
      firstName: student.firstName,
      lastName: student.lastName,
      email: student.email,
      grade: student.grade,
      section: student.section,
      avatarColor: student.avatarColor,
      average,
      attendanceRate: studentAttendance.length
        ? Math.round((attended / studentAttendance.length) * 100)
        : 0,
      grades: studentGrades.map((row) => ({
        id: row.id,
        assignment: row.assignment,
        score: row.score,
        maxScore: row.maxScore,
        feedback: row.feedback,
        term: row.term,
      })),
    };
  });

  return Response.json({
    course: { ...course, createdAt: course.createdAt.toISOString() },
    courses: owned.map((row) => ({ id: row.id, name: row.name, code: row.code })),
    term,
    data,
  });
}

/** Record or update a grade for a student in one of the teacher's courses. */
export async function POST(request: Request) {
  const { user, response } = await authorize(["teacher", "admin"]);
  if (!user) return response;

  try {
    const body = await request.json();
    const courseId = Number(body.courseId);
    const studentId = validLetterOrNumber(body.studentId);
    const assignment = String(body.assignment ?? "").trim();
    const maxScore = Math.max(1, Number(body.maxScore) || 100);
    const score = Number(body.score);
    const term = String(body.term ?? "Term 1").trim() || "Term 1";

    if (!courseId || !studentId || !assignment) {
      return Response.json({ error: "Course, student, and assignment are required." }, { status: 400 });
    }
    if (!Number.isFinite(score) || score < 0 || score > maxScore) {
      return Response.json({ error: `Score must be between 0 and ${maxScore}.` }, { status: 400 });
    }

    const owned = await teacherCourses(user.email, user.name);
    if (user.role === "teacher" && !owned.some((course) => course.id === courseId)) {
      return Response.json({ error: "You can only grade your own courses." }, { status: 403 });
    }

    const [student] = await db.select().from(students).where(eq(students.id, studentId)).limit(1);
    if (!student) return Response.json({ error: "Student not found." }, { status: 404 });
    const [enrollment] = await db.select({ id: enrollments.id }).from(enrollments)
      .where(and(eq(enrollments.studentId, studentId), eq(enrollments.courseId, courseId), eq(enrollments.status, "enrolled"))).limit(1);
    if (!enrollment) return Response.json({ error: "Grades can only be recorded for students enrolled in this course." }, { status: 403 });

    const [saved] = await db
      .insert(grades)
      .values({
        studentId,
        courseId,
        assignment,
        score,
        maxScore,
        term,
        feedback: String(body.feedback ?? "").trim(),
        recordedBy: user.name,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [grades.studentId, grades.courseId, grades.assignment, grades.term],
        set: {
          score,
          maxScore,
          feedback: String(body.feedback ?? "").trim(),
          recordedBy: user.name,
          updatedAt: new Date(),
        },
      })
      .returning();

    const [course] = await db.select().from(courses).where(eq(courses.id, courseId)).limit(1);
    await logActivity(
      "course",
      "Grade recorded",
      `${user.name} recorded ${score}/${maxScore} for ${student.firstName} ${student.lastName} in ${course?.name ?? "a course"}.`,
    );

    return Response.json({
      ...saved,
      createdAt: saved.createdAt.toISOString(),
      updatedAt: saved.updatedAt.toISOString(),
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Unable to save grade." },
      { status: 500 },
    );
  }
}

/** Remove a grade entry, restricted to the teacher's own courses. */
export async function DELETE(request: Request) {
  const { user, response } = await authorize(["teacher", "admin"]);
  if (!user) return response;

  const { searchParams } = new URL(request.url);
  const id = Number(searchParams.get("id"));
  if (!id) return Response.json({ error: "Grade id is required." }, { status: 400 });

  const [existing] = await db.select().from(grades).where(eq(grades.id, id)).limit(1);
  if (!existing) return Response.json({ error: "Grade not found." }, { status: 404 });

  const owned = await teacherCourses(user.email, user.name);
  if (user.role === "teacher" && !owned.some((course) => course.id === existing.courseId)) {
    return Response.json({ error: "You can only edit your own courses." }, { status: 403 });
  }

  await db.delete(grades).where(inArray(grades.id, [id]));
  return Response.json({ success: true });
}
