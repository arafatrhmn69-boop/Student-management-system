import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { ensureSeed } from "@/db/seed";

export const dynamic = "force-dynamic";

/** Single entry point: route each visitor to their role's home or to the login screen. */
export default async function RootPage() {
  await ensureSeed();
  const user = await getSession();
  if (!user) redirect("/login");
  redirect(`/${user.role}`);
}
