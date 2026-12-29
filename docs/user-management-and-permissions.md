# Northstar — User Management, Access Control & Inline Editing

This document describes the three features added to the Northstar workspace:

1. **User Management** — full CRUD for every account (Admin / Teacher / Student), with search,
   role & status filters, password reset, delete, and an AJAX Active/Inactive toggle.
2. **Role & Permission Management** — database-backed permissions with a switch matrix per role,
   enforced in Laravel middleware *and* reflected in the React UI.
3. **Inline cell editing** — editable cells on the Students table (name, class, phone, status) that
   save via AJAX on Enter/blur, cancel on Escape, and show a loading state plus a “Saved!” toast.

The existing Northstar design system (`resources/css/app.css`, sidebar, typography, colors) is reused;
no existing page or layout was restructured.

---

## 1. Upgrade steps for an existing installation

```bash
# 1. Install the new tables
php artisan migrate

# 2. Install the permission catalogue + default role matrix
php artisan db:seed --class=PermissionSeeder

# 3. Clear the permission cache (seeder does this, but harmless to repeat)
php artisan cache:clear

# 4. Rebuild the frontend bundle
npm run build

# 5. Sign in as admin@northstar.edu / admin123
```

A fresh install only needs `php artisan migrate --seed` — `DatabaseSeeder` now calls
`PermissionSeeder` before `DemoDataSeeder`.

> `PermissionSeeder` uses `updateOrCreate` / `firstOrCreate`, so re-running it never overwrites an
> administrator's custom toggles.

---

## 2. Database

### `permissions` (catalogue)

| column       | type           | notes                                            |
| ------------ | -------------- | ------------------------------------------------ |
| `id`         | bigint         |                                                  |
| `key`        | varchar(64)    | e.g. `can_edit_student`, unique                  |
| `label`      | varchar(120)   | human label shown in the UI                      |
| `description`| varchar(255)   | helper copy                                      |
| `group_name` | varchar(60)    | Students / Attendance / Finance / …              |
| `sort_order` | int            | display order                                    |
| timestamps   | timestamptz    |                                                  |

### `role_permissions` (matrix overrides)

| column           | type         | notes                                         |
| ---------------- | ------------ | --------------------------------------------- |
| `id`             | bigint       |                                               |
| `role`           | varchar(20)  | `admin` \| `teacher` \| `student` (CHECK)     |
| `permission_key` | varchar(64)  | FK → `permissions.key`, cascade on delete     |
| `allowed`        | boolean      | default `false`                               |
| timestamps       | timestamptz  |                                               |

Unique index on `(role, permission_key)`.

### Default matrix (`App\Services\PermissionService::DEFAULTS`)

| Permission                | Admin | Teacher | Student |
| ------------------------- | :---: | :-----: | :-----: |
| `can_add_student`         |  ✔︎   |    —    |    —    |
| `can_edit_student`        |  ✔︎   |    ✔︎   |    —    |
| `can_delete_student`      |  ✔︎   |    —    |    —    |
| `can_manage_attendance`   |  ✔︎   |    ✔︎   |    —    |
| `can_manage_fees`         |  ✔︎   |    —    |    —    |
| `can_view_reports`        |  ✔︎   |    ✔︎   |    —    |
| `can_manage_courses`      |  ✔︎   |    —    |    —    |
| `can_manage_events`       |  ✔︎   |    —    |    —    |
| `can_manage_settings`     |  ✔︎   |    —    |    —    |
| `can_manage_users`        |  ✔︎   |    —    |    —    |
| `can_manage_roles`        |  ✔︎   |    —    |    —    |

Administrators **always bypass** every check (both in `PermissionService::userHas()` and
`hasPermission()` on the client) and their column is read-only in the UI.
`can_manage_users` / `can_manage_roles` are reserved for administrators (marked “Admin only” in the
matrix) because they control the access-control system itself.

---

## 3. Backend

### New / changed files

```
database/migrations/2026_01_02_000001_create_permissions_tables.php
database/seeders/PermissionSeeder.php
database/seeders/DatabaseSeeder.php              (calls PermissionSeeder)
app/Models/Permission.php
app/Models/RolePermission.php
app/Models/AuthUser.php                          (status/permissions in session payload)
app/Services/PermissionService.php                (catalogue, defaults, cache, checks)
app/Http/Middleware/EnsurePermission.php          (alias: permission)
app/Http/Controllers/Api/UserController.php       (user CRUD + status + reset password)
app/Http/Controllers/Api/RolePermissionController.php
app/Http/Controllers/Api/StudentController.php    (inlineUpdate + scoped write checks)
app/Http/Controllers/Api/AuthController.php       (permissions in session, inactive blocking)
bootstrap/app.php                                 (registers `permission` middleware)
routes/api.php
routes/web.php                                    (documentation of the SPA fallback)
```

### API endpoints

All endpoints require `Authorization: Bearer <sanctum token>`.

| Method   | URI                          | Middleware                                          | Purpose                               |
| -------- | ---------------------------- | --------------------------------------------------- | ------------------------------------- |
| `GET`    | `/api/users`                 | `role:admin`, `permission:can_manage_users`         | Paginated list + counts               |
| `POST`   | `/api/users`                 | same                                                | Create user (optional temp password)  |
| `PATCH`  | `/api/users/{id}`            | same                                                | Update name/email/role/title/status   |
| `PATCH`  | `/api/users/{id}/status`     | same                                                | Active ↔ Inactive (AJAX toggle)       |
| `POST`   | `/api/users/{id}/reset-password` | same                                            | Set/generate password, revoke tokens  |
| `DELETE` | `/api/users/{id}`            | same                                                | Delete account                        |
| `GET`    | `/api/permissions`           | `role:admin`, `permission:can_manage_roles`         | Catalogue + matrix for all roles      |
| `PATCH`  | `/api/permissions/{role}`    | same                                                | Toggle keys / `restoreDefaults: true` |
| `PATCH`  | `/api/students/{id}/inline-update` | `role:admin,teacher`, `permission:can_edit_student` | Save a single table cell         |
| `GET`    | `/api/auth/permissions`      | `auth:sanctum`                                      | Current user's permission keys        |

Enforcement added to existing routes:

| Route                          | Gate                                                     |
| ------------------------------ | -------------------------------------------------------- |
| `POST /api/students`           | `role:admin,teacher` + `permission:can_add_student`      |
| `PATCH /api/students/{id}`     | `role:admin,teacher` + `permission:can_edit_student`     |
| `DELETE /api/students/{id}`    | `role:admin,teacher` + `permission:can_delete_student`   |
| `POST /api/attendance`         | `role:admin,teacher` + `permission:can_manage_attendance`|
| `POST/PATCH/DELETE /api/payments` | `permission:can_manage_fees`                          |
| `POST/PATCH/DELETE /api/courses`  | `permission:can_manage_courses`                       |
| `POST/PATCH/DELETE /api/events`   | `permission:can_manage_events`                        |
| `PATCH /api/settings`             | `permission:can_manage_settings`                      |

`EnsurePermission` returns `403` with
`{ "error": "You do not have permission to perform this action.", "missingPermission": "…" }`.

### Inline update payload

```http
PATCH /api/students/12/inline-update
Content-Type: application/json

{ "field": "grade", "value": "Grade 11" }
```

Accepted `field` values: `name` (full name, split into first/last), `firstName`, `lastName`,
`email`, `phone`, `grade`, `section`, `status`, `guardianName`, `guardianPhone`.
Returns the full serialized student, so the table can swap the row without a refetch.

### Security / integrity rules

- **Inactive accounts** are blocked in three places: login (`AuthController::login`), the `role`
  middleware, and the new `permission` middleware. Deactivating an account deletes its Sanctum
  tokens, and `/api/auth/session` also revokes the token and returns `403`.
- **Self-protection**: an admin cannot deactivate, delete, or change the role of their own account.
- **Last-admin protection**: the last active administrator cannot be deactivated, demoted, or deleted.
- **Password resets** revoke all of the user's tokens; a generated password is returned once so the
  admin can share it securely.
- **Teacher scope**: teachers only pass `authorizeStudentWrite()` for students enrolled in one of
  their courses, even when `can_edit_student` is enabled.
- **Admin bypass** is centralised in one place (`PermissionService::userHas`), so it cannot drift.
- Permission lookups are cached for 30 minutes (`northstar.role_permissions`) and flushed whenever
  the matrix changes or the seeder runs.

---

## 4. Frontend

### New / changed files

```
resources/js/lib/permissions.ts                    (keys + hasPermission helper)
resources/js/lib/types.ts                          (ManagedUser, PermissionMatrixResponse, …)
resources/js/lib/roles.ts                          (SessionUser.status / .permissions)
resources/js/components/InlineCell.tsx             (reusable inline editor)
resources/js/components/pages/UserManagement.tsx   (users + role & permissions tabs)
resources/js/components/pages/Students.tsx         (inline cells + gated actions)
resources/js/components/StudentManagementApp.tsx   (sidebar link, page, permission gating)
resources/js/components/shell/DashboardShell.tsx   (user activity icons/links)
resources/js/components/pages/Overview.tsx         (gated Add/Export actions)
resources/js/components/pages/Attendance.tsx       (read-only when unauthorized)
resources/js/components/pages/Fees.tsx             (gated payment actions)
resources/js/components/pages/Courses.tsx          (gated course actions)
resources/js/components/pages/Calendar.tsx         (uses readOnly from permission)
resources/js/components/pages/Reports.tsx          (gated export/print)
resources/js/components/pages/Settings.tsx         (read-only save when unauthorized)
resources/js/components/teacher/TeacherApp.tsx     (attendance + calendar permissions)
resources/css/app.css                              (inline cell, users, permissions styles)
```

### Session payload

`GET /api/auth/session` and `POST /api/auth/login` now return:

```json
{
  "user": {
    "id": 1,
    "name": "Alex Morgan",
    "email": "admin@northstar.edu",
    "role": "admin",
    "title": "School Administrator",
    "avatarColor": "violet",
    "studentId": null,
    "status": "active",
    "permissions": ["can_add_student", "can_edit_student", "…"]
  },
  "token": "…"
}
```

Use the helper in any component:

```tsx
import { hasPermission } from "@/lib/permissions";

if (hasPermission(user, "can_delete_student")) {
  // render the delete button
}
```

`usePermissions`-style access inside `StudentManagementApp` is available through the memoised
`can("can_edit_student")` helper.

### Sidebar

`User management` sits under the **WORKSPACE** section (last item, `UserCog` icon) and only renders
when the signed-in user has `can_manage_users`. Reports is likewise hidden without
`can_view_reports`. The route is `/admin?view=users`; the Role & Permissions tab is
`/admin?view=users&tab=permissions`.

### Inline editing behaviour (`InlineCell`)

- Click (or keyboard-focus) a cell → input/select appears with the current value selected.
- **Enter** or **blur** → `PATCH /api/students/{id}/inline-update`, spinner while in flight,
  green check + **“Saved!”** toast on success; the row updates in place.
- **Escape** → cancels and restores the previous value.
- Errors keep the old value and show an error toast.
- Unauthorized cells render as plain text (no pencil affordance).
- Editable cells: student name (full name split into first/last), phone, class/grade (select),
  status (select: active / inactive / graduated / transferred).

---

## 5. Manual QA checklist

1. Sign in as **admin** → sidebar shows **User management** → Users tab loads accounts and counts.
2. Search “sarah”, filter by Teacher → list narrows; pagination works.
3. **Add user** with no password → a temporary password modal appears; copy it.
4. Sign out and sign in as the new user with that password → correct role workspace opens.
5. As admin, toggle that account to **Inactive** → sign-in fails with
   “This account has been deactivated…”. An already-open session is signed out.
6. **Reset password** → old password fails, new one works.
7. Delete a user → row disappears; deleting yourself or the last admin is blocked with a message.
8. Role & permissions → Teacher → toggle **Delete students** off/on; the toast confirms;
   reload the page and the switches persist.
9. Sign in as **teacher** → attendance save button reflects `can_manage_attendance`; grant
   `can_add_student` and the API accepts `POST /api/students` (UI in the admin workspace).
10. As admin on **Students**, click a name → rename → Enter → “Saved!” toast, no reload; reload the
    page to confirm persistence. Same for class (select), phone, and status.
11. Press Escape mid-edit → value is untouched.
12. Remove `can_edit_student` for the admin? Not possible — admins always keep access; instead open
    the app as a teacher without the permission and confirm pencil hints/inputs are absent.
13. `GET /api/users` as a teacher without `can_manage_users` → `403` with the permission error.

---

## 6. Notes

- Students’ table inline edits are intentionally limited to fields that do not require cross-record
  validation (fees are still edited through the student form/fees module).
- Grants for capabilities whose screen is not part of a role's workspace (for example
  `can_manage_fees` for a teacher) are still stored and enforced at the API layer; the UI only hides
  controls that exist in that workspace.
- If you add a new permission, add it to `PermissionService::PERMISSIONS` (+ `DEFAULTS`),
  `PERMISSION_KEYS` in `resources/js/lib/permissions.ts`, and re-run `PermissionSeeder`.
