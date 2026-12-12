import { eq } from "drizzle-orm";
import { db } from "@/db";
import { courses } from "@/db/schema";
import { logActivity } from "@/lib/data";
import { authorize } from "@/lib/session";
import { courseUpdateSchema, idParamSchema, readJson, validationError } from "@/lib/validation";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  const { user, response } = await authorize(["admin"]);
  if (!user) return response;
  try {
    const parsedId = idParamSchema.safeParse((await params).id);
    if (!parsedId.success) return Response.json({ error: "Course not found." }, { status: 404 });
    const parsed = courseUpdateSchema.safeParse(await readJson(request));
    if (!parsed.success) return validationError(parsed.error);
    const id = parsedId.data;
    const updates = parsed.data;
    const [course] = await db.update(courses).set(updates).where(eq(courses.id, id)).returning();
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
  const parsedId = idParamSchema.safeParse((await params).id);
  if (!parsedId.success) return Response.json({ error: "Course not found." }, { status: 404 });
  const [course] = await db.delete(courses).where(eq(courses.id, parsedId.data)).returning();
  if (!course) return Response.json({ error: "Course not found." }, { status: 404 });
  await logActivity("course", "Course removed", `${course.name} was removed from the curriculum.`);
  return Response.json({ success: true });
}
