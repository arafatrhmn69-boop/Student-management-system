import { getTeacherWorkspace } from "@/lib/data";
import { authorize } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const { user, response } = await authorize(["teacher", "admin"]);
  if (!user) return response;
  try {
    return Response.json(await getTeacherWorkspace(user.email, user.name));
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Unable to load your teaching workspace." },
      { status: 500 },
    );
  }
}
