import { getDashboardData } from "@/lib/data";
import { authorize } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const { user, response } = await authorize(["admin"]);
  if (!user) return response;
  try {
    return Response.json(await getDashboardData());
  } catch {
    return Response.json({ error: "Unable to load dashboard data." }, { status: 500 });
  }
}
