import { getStudentPortal } from "@/lib/data";
import { authorize } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const { user, response } = await authorize(["student"]);
  if (!user) return response;
  if (!user.studentId) {
    return Response.json(
      { error: "Your account is not linked to a student record yet." },
      { status: 404 },
    );
  }
  try {
    const portal = await getStudentPortal(user.studentId);
    if (!portal) {
      return Response.json({ error: "Student record not found." }, { status: 404 });
    }
    return Response.json(portal);
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Unable to load your portal." },
      { status: 500 },
    );
  }
}
