import { and, count, desc, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { students } from "@/db/schema";
import { logActivity } from "@/lib/data";
import { authorize } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { user, response } = await authorize(["admin","teacher"]);
  if (!user) return response;
  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim() ?? "";
  const grade = searchParams.get("grade") ?? "";
  const status = searchParams.get("status") ?? "";
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit")) || 8));

  const filters = [];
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

  return Response.json({
    data: rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })),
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
    const body = await request.json();
    const firstName = text(body.firstName);
    const lastName = text(body.lastName);
    const email = text(body.email).toLowerCase();
    const grade = text(body.grade);
    if (!firstName || !lastName || !email || !grade) {
      return Response.json({ error: "First name, last name, email, and grade are required." }, { status: 400 });
    }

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
        phone: text(body.phone, "+1 (555) 000-0000"),
        gender: text(body.gender, "Female"),
        dateOfBirth: text(body.dateOfBirth, "2009-01-01"),
        grade,
        section: text(body.section, "A"),
        status: text(body.status, "active"),
        address: text(body.address, "Address not provided"),
        guardianName: text(body.guardianName, `${firstName}'s guardian`),
        guardianPhone: text(body.guardianPhone, "+1 (555) 000-0000"),
        enrollmentDate: text(body.enrollmentDate, today),
        totalFees: number(body.totalFees, 1800),
        paidFees: number(body.paidFees, 0),
        avatarColor: ["violet", "blue", "green", "amber", "rose", "cyan"][Math.floor(Math.random() * 6)],
        notes: text(body.notes),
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
