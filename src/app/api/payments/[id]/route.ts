import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { payments, students } from "@/db/schema";
import { logActivity } from "@/lib/data";
import { authorize } from "@/lib/session";
import { idParamSchema, paymentUpdateSchema, readJson, validationError } from "@/lib/validation";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  const { user, response } = await authorize(["admin"]);
  if (!user) return response;
  const parsedId = idParamSchema.safeParse((await params).id);
  if (!parsedId.success) return Response.json({ error: "Payment not found." }, { status: 404 });
  const parsed = paymentUpdateSchema.safeParse(await readJson(request));
  if (!parsed.success) return validationError(parsed.error);
  const id = parsedId.data;
  const updates = parsed.data;

  try {
    const current = (await db.select().from(payments).where(eq(payments.id, id)).limit(1))[0];
    if (!current) return Response.json({ error: "Payment not found." }, { status: 404 });
    const result = await db.transaction(async (tx) => {
      const [student] = await tx.select().from(students).where(eq(students.id, current.studentId)).limit(1).for("update");
      if (!student) throw new Error("Student not found.");
      const [payment] = await tx.select().from(payments).where(and(eq(payments.id, id), eq(payments.studentId, student.id))).limit(1).for("update");
      if (!payment) throw new Error("Payment not found.");
      const amount = updates.amount ?? payment.amount;
      const paidFees = student.paidFees - payment.amount + amount;
      if (paidFees < 0 || paidFees > student.totalFees) {
        throw new Error("Updated payment would exceed the student's remaining fee balance.");
      }
      const [saved] = await tx.update(payments).set({
        ...updates,
        status: updates.amount === undefined ? payment.status : paidFees >= student.totalFees ? "paid" : "partial",
      }).where(eq(payments.id, id)).returning();
      await tx.update(students).set({ paidFees }).where(eq(students.id, student.id));
      return { saved, student };
    });
    await logActivity("payment", "Payment updated", `${result.student.firstName} ${result.student.lastName}'s payment ${result.saved.reference} was updated.`);
    return Response.json({ ...result.saved, createdAt: result.saved.createdAt.toISOString() });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update payment.";
    return Response.json({ error: message }, { status: message === "Payment not found." ? 404 : 400 });
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  const { user, response } = await authorize(["admin"]);
  if (!user) return response;
  const parsedId = idParamSchema.safeParse((await params).id);
  if (!parsedId.success) return Response.json({ error: "Payment not found." }, { status: 404 });
  const id = parsedId.data;

  try {
    const current = (await db.select().from(payments).where(eq(payments.id, id)).limit(1))[0];
    if (!current) return Response.json({ error: "Payment not found." }, { status: 404 });
    const result = await db.transaction(async (tx) => {
      const [student] = await tx.select().from(students).where(eq(students.id, current.studentId)).limit(1).for("update");
      if (!student) throw new Error("Student not found.");
      const [payment] = await tx.select().from(payments).where(and(eq(payments.id, id), eq(payments.studentId, student.id))).limit(1).for("update");
      if (!payment) throw new Error("Payment not found.");
      const paidFees = Math.max(0, student.paidFees - payment.amount);
      await tx.delete(payments).where(eq(payments.id, id));
      await tx.update(students).set({ paidFees }).where(eq(students.id, student.id));
      return { student, payment };
    });
    await logActivity("payment", "Payment deleted", `${result.student.firstName} ${result.student.lastName}'s payment ${result.payment.reference} was removed.`);
    return Response.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to delete payment.";
    return Response.json({ error: message }, { status: message === "Payment not found." ? 404 : 400 });
  }
}
