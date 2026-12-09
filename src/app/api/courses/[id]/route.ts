import { eq } from "drizzle-orm";
import { db } from "@/db";
import { courses } from "@/db/schema";
import { logActivity } from "@/lib/data";
import { authorize } from "@/lib/session";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  const { user, response } = await authorize(["admin"]);
  if (!user) return response;
  try {
    const { id } = await params;
    const body = await request.json();
    const updates: Record<string, unknown> = {};
    ["name", "code", "instructor", "instructorEmail", "color", "schedule", "room", "status", "description"].forEach((field) => {
      if (body[field] !== undefined) updates[field] = String(body[field]).trim();
    });
    ["credits", "capacity", "enrolled"].forEach((field) => {
      if (body[field] !== undefined) updates[field] = Math.max(0, Number(body[field]) || 0);
    });
    if (!Object.keys(updates).length) return Response.json({ error: "No changes provided." }, { status: 400 });
    const [course] = await db.update(courses).set(updates).where(eq(courses.id, Number(id))).returning();
    if (!course) return Response.json({ error: "Course not found." }, { status: 404 });
    await logActivity("course", "Course updated", `${course.name} details were updated.`);
    return Response.json({ ...course, createdAt: course.createdAt.toISOString() });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update course.";
    const unique = message.includes("duplicate") || message.includes("unique");
    return Response.json({ error: unique ? "This course code is already in use." : message }, { status: unique ? 409 : 500 });
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  const { user, response } = await authorize(["admin"]);
  if (!user) return response;
  const { id } = await params;
  const [course] = await db.delete(courses).where(eq(courses.id, Number(id))).returning();
  if (!course) return Response.json({ error: "Course not found." }, { status: 404 });
  await logActivity("course", "Course removed", `${course.name} was removed from the curriculum.`);
  return Response.json({ success: true });
}
