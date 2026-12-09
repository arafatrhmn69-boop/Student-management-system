import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { ensureSeed } from "@/db/seed";
import { getTeacherWorkspace } from "@/lib/data";
import { TeacherApp } from "@/components/teacher/TeacherApp";

export const dynamic = "force-dynamic";

export default async function TeacherPage() {
  await ensureSeed();
  const user = await getSession();
  if (!user) redirect("/login?next=/teacher");
  if (user.role !== "teacher") redirect(`/${user.role}`);

  const workspace = await getTeacherWorkspace(user.email, user.name);
  return <TeacherApp user={user} initialWorkspace={workspace} />;
}
