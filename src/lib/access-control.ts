import type { Role, SessionUser } from "@/lib/roles";

export function hasRoleAccess(user: Pick<SessionUser, "role"> | null | undefined, allowed: readonly Role[]) {
  return Boolean(user && allowed.includes(user.role));
}

export function canAccessStudent(user: SessionUser, studentId: number, assignedCourseIds: readonly number[], studentCourseIds: readonly number[]) {
  if (user.role === "admin") return true;
  if (user.role === "student") return user.studentId === studentId;
  return assignedCourseIds.some((courseId) => studentCourseIds.includes(courseId));
}
