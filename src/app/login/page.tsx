import { Suspense } from "react";
import type { Metadata } from "next";
import { LoginScreen } from "@/components/auth/LoginScreen";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in — Northstar",
  description: "Sign in to your Northstar school workspace as an administrator, teacher, or student.",
};

export default async function LoginPage() {
  return (
    <Suspense fallback={<div className="auth-page" />}>
      <LoginScreen />
    </Suspense>
  );
}
