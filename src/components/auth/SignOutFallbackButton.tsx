"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch, clearToken } from "@/lib/api";

export function SignOutFallbackButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const signOut = async () => {
    setBusy(true);
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {
      /* Even if the request fails we still clear the local session. */
    } finally {
      clearToken();
      router.replace("/login?signedOut=1");
      router.refresh();
    }
  };

  return (
    <button className="button button-primary" onClick={signOut} disabled={busy}>
      {busy ? "Signing out…" : "Sign out"}
    </button>
  );
}
