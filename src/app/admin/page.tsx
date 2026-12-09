import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { ensureSeed } from "@/db/seed";
import { getDashboardData } from "@/lib/data";
import { StudentManagementApp } from "@/components/StudentManagementApp";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  await ensureSeed();
  const user = await getSession();
  if (!user) redirect("/login?next=/admin");
  if (user.role !== "admin") redirect(`/${user.role}`);

  const initialData = await getDashboardData();
  return <StudentManagementApp user={user} initialData={initialData} />;
}
