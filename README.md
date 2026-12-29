# Northstar — Student Management System

A unified **Laravel 11 + React (Vite)** school management application. Administrators, teachers, and students each get a role-based workspace served from a single Laravel app.

## Architecture

- **Backend & Web Server:** Laravel 11 (PHP 8.2+, MySQL, Sanctum token auth).
- **Frontend:** React 19, TypeScript, Tailwind CSS 4, React Router, built with Vite into `public/build/` and served via `resources/views/app.blade.php`.
- **Single Deployment:** No Node.js runtime is required on production (such as cPanel) once `npm run build` has generated `public/build/`.

## Roles & Demo Accounts

| Role    | Email                   | Password     | Landing page |
| ------- | ----------------------- | ------------ | ------------ |
| Admin   | `admin@northstar.edu`   | `admin123`   | `/admin`     |
| Teacher | `teacher@northstar.edu` | `teacher123` | `/teacher`   |
| Student | `student@northstar.edu` | `student123` | `/student`   |

## Administration features

- **User Management** (`Admin → User management`, under WORKSPACE) — create, edit, delete accounts,
  reset passwords, and toggle Active/Inactive status over AJAX. Inactive accounts cannot sign in.
- **Role & Permissions** (same page, second tab) — database-backed permission matrix per role with
  instant-saving switches, enforced by Laravel middleware and reflected in the React UI.
- **Inline student editing** — click a name, class, phone, or status cell in the Students table to
  edit it in place; Enter/blur saves with a toast, Escape cancels.

Full details (schema, endpoint list, permission matrix, upgrade steps, QA checklist):
[`docs/user-management-and-permissions.md`](docs/user-management-and-permissions.md).

Existing installations: run `php artisan migrate` and `php artisan db:seed --class=PermissionSeeder`
before rebuilding the frontend with `npm run build`.

## Local Development

```bash
composer install
cp .env.example .env
php artisan key:generate
# Configure DB_* in .env, then:
php artisan migrate --seed

npm install
npm run build   # builds React assets into public/build/
php artisan serve --host=127.0.0.1 --port=8000
```

For hot-reloading while editing React files, run `npm run dev` in a second terminal alongside `php artisan serve`.

## Deploying to cPanel (PHP + MySQL Only)

1. Run `npm run build` locally so `public/build/` is up to date.
2. Zip the project (excluding `node_modules/` and `.git/`) and upload/extract it to your cPanel account.
3. Point your domain's Document Root to the `public/` directory.
4. Create a MySQL database/user in cPanel, configure `.env` (`APP_ENV=production`, `APP_DEBUG=false`, `APP_URL`, `DB_*`), and run `php artisan migrate --force --seed` (or import your SQL dump via phpMyAdmin).
