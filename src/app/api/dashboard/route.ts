import { getDashboardData } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json(await getDashboardData());
  } catch {
    return Response.json({ error: "Unable to load dashboard data." }, { status: 500 });
  }
}
