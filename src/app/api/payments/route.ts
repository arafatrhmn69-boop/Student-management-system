import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { payments, students } from "@/db/schema";
import { logActivity } from "@/lib/data";
import { authorize } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { user, response } = await authorize(["admin"]);
  if (!user) return response;
  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim() ?? "";
  const status = searchParams.get("status") ?? "";
  const filters = [];
  if (search) filters.push(or(ilike(students.firstName, `%${search}%`), ilike(students.lastName, `%${search}%`), ilike(payments.reference, `%${search}%`)));
  if (status) filters.push(eq(payments.status, status));

  const rows = await db
    .select({
      id: payments.id,
      studentId: payments.studentId,
      amount: payments.amount,
      method: payments.method,
      status: payments.status,
      reference: payments.reference,
      paidAt: payments.paidAt,
      description: payments.description,
      createdAt: payments.createdAt,
      studentName: sql<string>`${students.firstName} || ' ' || ${students.lastName}`,
      studentCode: students.studentId,
    })
    .from(payments)
    .innerJoin(students, eq(payments.studentId, students.id))
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(payments.paidAt))
    .limit(100);

  return Response.json({ data: rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })) });
}

export async function POST(request: Request) {
  const { user, response } = await authorize(["admin"]);
  if (!user) return response;
  try {
    const body = await request.json();
    const studentId = Number(body.studentId);
    const amount = Number(body.amount);
    const method = String(body.method ?? "").trim();
    if (!studentId || !Number.isFinite(amount) || amount <= 0 || !method) {
      return Response.json({ error: "Student, amount, and payment method are required." }, { status: 400 });
    }

    const result = await db.transaction(async (tx) => {
      const [student] = await tx.select().from(students).where(eq(students.id, studentId)).limit(1);
      if (!student) throw new Error("Student not found.");
      const remaining = Math.max(0, student.totalFees - student.paidFees);
      if (remaining === 0) throw new Error("This student has already paid all fees.");
      const appliedAmount = Math.min(amount, remaining);
      const [payment] = await tx.insert(payments).values({
        studentId,
        amount: appliedAmount,
        method,
        status: appliedAmount === remaining ? "paid" : "partial",
        reference: String(body.reference ?? "").trim() || `PAY-${Date.now().toString().slice(-8)}`,
        paidAt: String(body.paidAt ?? new Date().toISOString().slice(0, 10)),
        description: String(body.description ?? "").trim() || "Tuition fee payment",
      }).returning();
      await tx.update(students).set({ paidFees: student.paidFees + appliedAmount }).where(eq(students.id, studentId));
      return { payment, student };
    });

    await logActivity("payment", "Fee payment received", `${result.student.firstName} ${result.student.lastName} paid $${result.payment.amount.toLocaleString()} via ${result.payment.method}.`);
    return Response.json({ ...result.payment, createdAt: result.payment.createdAt.toISOString() }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to record payment.";
    return Response.json({ error: message }, { status: message === "Student not found." ? 404 : 400 });
  }
}
