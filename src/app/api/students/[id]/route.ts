import { and, eq, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import { courses, enrollments, students } from "@/db/schema";
import { logActivity } from "@/lib/data";
import { authorize } from "@/lib/session";
import { canAccessStudent } from "@/lib/access-control";
import { idParamSchema, studentUpdateSchema, readJson, validationError } from "@/lib/validation";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const { user, response } = await authorize(["admin","teacher","student"]);
  if (!user) return response;
  const { id } = await params;
  const studentId = Number(id);
  if (!Number.isSafeInteger(studentId) || studentId < 1) return Response.json({ error: "Student not found." }, { status: 404 });
  if (user.role !== "admin") {
    const assigned = user.role === "teacher"
      ? await db.select({ id: courses.id }).from(courses).where(or(eq(courses.instructorEmail, user.email), eq(courses.instructor, user.name)))
      : [];
    const studentEnrollments = await db.select({ courseId: enrollments.courseId }).from(enrollments)
      .where(and(eq(enrollments.studentId, studentId), eq(enrollments.status, "enrolled")));
    if (!canAccessStudent(user, studentId, assigned.map((course) => course.id), studentEnrollments.map((row) => row.courseId))) {
      return Response.json({ error: user.role === "student" ? "You can only view your own student record." : "You can only view students enrolled in your courses." }, { status: 403 });
    }
  }
  const [student] = await db.select().from(students).where(eq(students.id, studentId)).limit(1);
  if (!student) return Response.json({ error: "Student not found." }, { status: 404 });
  if (user.role === "teacher") {
    const { phone: _phone, address: _address, guardianName: _guardianName, guardianPhone: _guardianPhone, totalFees: _totalFees, paidFees: _paidFees, notes: _notes, ...visible } = student;
    return Response.json({ ...visible, createdAt: student.createdAt.toISOString() });
  }
  return Response.json({ ...student, createdAt: student.createdAt.toISOString() });
}

export async function PATCH(request: Request, { params }: Context) {
  const { user, response } = await authorize(["admin"]);
  if (!user) return response;
  try {
    const parsedId = idParamSchema.safeParse((await params).id);
    if (!parsedId.success) return Response.json({ error: "Student not found." }, { status: 404 });
    const parsed = studentUpdateSchema.safeParse(await readJson(request));
    if (!parsed.success) return validationError(parsed.error);
    const id = parsedId.data;
    const updates = parsed.data;
    const student = await db.transaction(async (tx) => {
      const [current] = await tx.select().from(students).where(eq(students.id, id)).limit(1).for("update");
      if (!current) return null;
      const newTotal = updates.totalFees ?? current.totalFees;
      if (current.paidFees > newTotal) throw new Error("Total fees cannot be lower than recorded payments.");
      const [updated] = await tx.update(students).set(updates).where(eq(students.id, id)).returning();
      return updated ?? null;
    });
    if (!student) return Response.json({ error: "Student not found." }, { status: 404 });
    await logActivity("student", "Student record updated", `${student.firstName} ${student.lastName}'s profile was updated.`);
    return Response.json({ ...student, createdAt: student.createdAt.toISOString() });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update student.";
    const unique = message.includes("duplicate") || message.includes("unique");
    const balanceConflict = message === "Total fees cannot be lower than recorded payments.";
    return Response.json({ error: unique ? "This email is already in use." : message }, { status: balanceConflict ? 400 : unique ? 409 : 500 });
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  const { user, response } = await authorize(["admin"]);
  if (!user) return response;
  const parsedId = idParamSchema.safeParse((await params).id);
  if (!parsedId.success) return Response.json({ error: "Student not found." }, { status: 404 });
  const [student] = await db.delete(students).where(eq(students.id, parsedId.data)).returning();
  if (!student) return Response.json({ error: "Student not found." }, { status: 404 });
  await logActivity("student", "Student removed", `${student.firstName} ${student.lastName} was removed from the system.`);
  return Response.json({ success: true });
}
