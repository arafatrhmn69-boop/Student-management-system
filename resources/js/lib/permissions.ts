"use client";

import type { SessionUser } from "@/lib/roles";

/**
 * Permission keys mirrored from App\Services\PermissionService.
 * The backend is the source of truth; these constants let the UI hide or
 * disable actions without a round trip.
 */
export const PERMISSION_KEYS = [
  "can_add_student",
  "can_edit_student",
  "can_delete_student",
  "can_manage_attendance",
  "can_manage_fees",
  "can_view_reports",
  "can_manage_courses",
  "can_manage_events",
  "can_manage_settings",
  "can_manage_users",
  "can_manage_roles",
] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];

/**
 * Mirrors the backend rule: administrators always pass, everyone else needs
 * the key in the permission list returned with their session.
 */
export function hasPermission(
  user: SessionUser | null | undefined,
  permission: PermissionKey,
): boolean {
  if (!user) return false;
  if (user.role === "admin") return true;
  return Array.isArray(user.permissions) && user.permissions.includes(permission);
}

export function canAny(
  user: SessionUser | null | undefined,
  permissions: PermissionKey[],
): boolean {
  return permissions.some((permission) => hasPermission(user, permission));
}

export type Can = (permission: PermissionKey) => boolean;

export function makeCan(user: SessionUser | null | undefined): Can {
  return (permission: PermissionKey) => hasPermission(user, permission);
}
