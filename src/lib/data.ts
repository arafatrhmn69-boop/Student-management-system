import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/session-config";
import type { DashboardData, StudentPortal, TeacherWorkspace } from "@/lib/types";

const API_BASE =
  (process.env.API_URL_INTERNAL || process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

async function authHeaders(): Promise<Record<string, string>> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  const headers: Record<string, string> = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function serverGet<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: await authHeaders(),
    cache: "no-store",
  });

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const message =
      data && typeof data === "object" && "error" in data
        ? String((data as { error: unknown }).error)
        : `Request failed (${response.status})`;
    throw new Error(message);
  }

  return data as T;
}

export async function getDashboardData(): Promise<DashboardData> {
  return serverGet<DashboardData>("/api/dashboard");
}

export async function getTeacherWorkspace(_email: string, _name: string): Promise<TeacherWorkspace> {
  // The Laravel backend derives the teacher from the authenticated token.
  return serverGet<TeacherWorkspace>("/api/teacher/workspace");
}

export async function getStudentPortal(_studentId: number): Promise<StudentPortal | null> {
  // The Laravel backend derives the student record from the authenticated token.
  try {
    return await serverGet<StudentPortal>("/api/student/portal");
  } catch (error) {
    if (error instanceof Error && /not found|not linked/i.test(error.message)) {
      return null;
    }
    throw error;
  }
}
