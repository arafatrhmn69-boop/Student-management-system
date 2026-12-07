import { ensureSeed } from "@/db/seed";
import { getDashboardData } from "@/lib/data";
import { StudentManagementApp } from "@/components/StudentManagementApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await ensureSeed();
  const initialData = await getDashboardData();
  return <StudentManagementApp initialData={initialData} />;
}
