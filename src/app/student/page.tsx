import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { ensureSeed } from "@/db/seed";
import { getStudentPortal } from "@/lib/data";
import { StudentApp } from "@/components/student/StudentApp";

export const dynamic = "force-dynamic";

export default async function StudentPage() {
  await ensureSeed();
  const user = await getSession();
  if (!user) redirect("/login?next=/student");
  if (user.role !== "student") redirect(`/${user.role}`);

  const portal = user.studentId ? await getStudentPortal(user.studentId) : null;
  if (!portal) {
    return (
      <main className="auth-page">
        <div className="panel student-missing">
          <h1>Your student record is missing</h1>
          <p>We could not find a student profile linked to {user.email}. Please contact the school office.</p>
          <form action="/api/auth/logout" method="post"><button className="button button-primary">Sign out</button></form>
        </div>
      </main>
    );
  }

  return <StudentApp user={user} initialPortal={portal} />;
}
