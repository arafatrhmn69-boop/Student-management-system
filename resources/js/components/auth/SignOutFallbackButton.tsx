"use client";

import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { apiFetch, clearToken } from "@/lib/api";

export function SignOutFallbackButton() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const signOut = async () => {
    setBusy(true);
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {
      /* Even if the request fails we still clear the local session. */
    } finally {
      clearToken();
      navigate("/login?signedOut=1", { replace: true });
    }
  };

  return (
    <button className="button button-primary" onClick={signOut} disabled={busy}>
      {busy ? "Signing out…" : "Sign out"}
    </button>
  );
}
