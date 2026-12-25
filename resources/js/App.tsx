import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { LoginScreen } from "@/components/auth/LoginScreen";
import { SignOutFallbackButton } from "@/components/auth/SignOutFallbackButton";
import { StudentManagementApp } from "@/components/StudentManagementApp";
import { TeacherApp } from "@/components/teacher/TeacherApp";
import { StudentApp } from "@/components/student/StudentApp";
import { GorgeousLoader } from "@/components/ui/GorgeousLoader";
import { apiFetch, clearToken, getToken } from "@/lib/api";
import { isRole, type Role, type SessionUser } from "@/lib/roles";
import type { DashboardData, StudentPortal, TeacherWorkspace } from "@/lib/types";

function FullPageLoader() {
  return (
    <main className="gorgeous-app-shell">
      <GorgeousLoader />
    </main>
  );
}

async function fetchSessionUser(): Promise<SessionUser | null> {
  if (!getToken()) return null;
  try {
    const data = await apiFetch<{ user: SessionUser | null }>("/api/auth/session");
    return data?.user && isRole(data.user.role) ? data.user : null;
  } catch {
    clearToken();
    return null;
  }
}

function RootRedirect() {
  const [target, setTarget] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchSessionUser().then((user) => {
      if (!active) return;
      setTarget(user ? `/${user.role}` : "/login");
    });
    return () => {
      active = false;
    };
  }, []);

  if (!target) return <FullPageLoader />;
  return <Navigate to={target} replace />;
}

function RolePortal<T>({
  requiredRole,
  endpoint,
  render,
  allowNotFound = false,
}: {
  requiredRole: Role;
  endpoint: string;
  render: (user: SessionUser, data: T | null) => React.ReactNode;
  allowNotFound?: boolean;
}) {
  const location = useLocation();
  const [state, setState] = useState<
    | { status: "loading" }
    | { status: "redirect"; to: string }
    | { status: "error"; message: string }
    | { status: "ready"; user: SessionUser; data: T | null }
  >({ status: "loading" });

  useEffect(() => {
    let active = true;
    setState({ status: "loading" });

    (async () => {
      const user = await fetchSessionUser();
      if (!active) return;

      if (!user) {
        const next = encodeURIComponent(location.pathname);
        setState({ status: "redirect", to: `/login?next=${next}` });
        return;
      }

      if (user.role !== requiredRole) {
        setState({ status: "redirect", to: `/${user.role}` });
        return;
      }

      try {
        const data = await apiFetch<T>(endpoint);
        if (!active) return;
        setState({ status: "ready", user, data });
      } catch (err) {
        if (!active) return;
        const message = err instanceof Error ? err.message : "Failed to load workspace.";
        const status = (err as { status?: number })?.status;
        if (status === 401) {
          clearToken();
          setState({ status: "redirect", to: `/login?next=${encodeURIComponent(location.pathname)}` });
          return;
        }
        if (allowNotFound && (status === 404 || /not found|not linked/i.test(message))) {
          setState({ status: "ready", user, data: null });
          return;
        }
        setState({ status: "error", message });
      }
    })();

    return () => {
      active = false;
    };
  }, [requiredRole, endpoint, allowNotFound, location.pathname]);

  if (state.status === "loading") return <FullPageLoader />;
  if (state.status === "redirect") return <Navigate to={state.to} replace />;
  if (state.status === "error") {
    return (
      <main className="auth-page">
        <div className="panel student-missing">
          <h1>Unable to load workspace</h1>
          <p>{state.message}</p>
          <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center" }}>
            <button className="button button-secondary" onClick={() => window.location.reload()}>
              Try again
            </button>
            <SignOutFallbackButton />
          </div>
        </div>
      </main>
    );
  }

  return <>{render(state.user, state.data)}</>;
}

function AdminRoute() {
  return (
    <RolePortal<DashboardData>
      requiredRole="admin"
      endpoint="/api/dashboard"
      render={(user, data) => <StudentManagementApp user={user} initialData={data!} />}
    />
  );
}

function TeacherRoute() {
  return (
    <RolePortal<TeacherWorkspace>
      requiredRole="teacher"
      endpoint="/api/teacher/workspace"
      render={(user, data) => <TeacherApp user={user} initialWorkspace={data!} />}
    />
  );
}

function StudentRoute() {
  return (
    <RolePortal<StudentPortal>
      requiredRole="student"
      endpoint="/api/student/portal"
      allowNotFound
      render={(user, portal) => {
        if (!portal) {
          return (
            <main className="auth-page">
              <div className="panel student-missing">
                <h1>Your student record is missing</h1>
                <p>
                  We could not find a student profile linked to {user.email}. Please contact the school office.
                </p>
                <SignOutFallbackButton />
              </div>
            </main>
          );
        }
        return <StudentApp user={user} initialPortal={portal} />;
      }}
    />
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/login" element={<LoginScreen />} />
        <Route path="/admin/*" element={<AdminRoute />} />
        <Route path="/teacher/*" element={<TeacherRoute />} />
        <Route path="/student/*" element={<StudentRoute />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
