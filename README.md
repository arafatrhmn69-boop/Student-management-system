# Northstar — Student Management System

A Next.js + Tailwind school workspace with a role-based Laravel REST API backend.
Administrators, teachers, and students each get a purpose-built dashboard behind a single,
signed-in session.

## Architecture

- **Frontend:** Next.js 16 (App Router), React 19, Tailwind CSS 4 (this repo root).
- **Backend:** Laravel 11 REST API in [`/backend`](./backend) (PostgreSQL, Sanctum token auth).
- The browser calls `/api/*` on Next.js, which forwards requests to Laravel using `API_URL_INTERNAL` or `NEXT_PUBLIC_API_URL` (defaults to `http://127.0.0.1:8000`).

## Roles & demo accounts

The sign-in screen at `/login` has three role tabs and prints the matching demo credentials
(one click fills the form):

| Role    | Email                   | Password     | Landing page |
| ------- | ----------------------- | ------------ | ------------ |
| Admin   | `admin@northstar.edu`   | `admin123`   | `/admin`     |
| Teacher | `teacher@northstar.edu` | `teacher123` | `/teacher`   |
| Student | `student@northstar.edu` | `student123` | `/student`   |

Additional student logins are seeded from the demo roster (e.g. `phoenix.baker@northstar.edu`)
using the same `student123` password.

## What each role can do

- **Admin** (`/admin`) — the full dashboard: students, courses, attendance, fees & payments,
  calendar, reports, and workspace settings.
- **Teacher** (`/teacher`) — teaching overview, assigned courses, attendance registers scoped to
  their own classes, and a gradebook for publishing/updating assessment scores.
- **Student** (`/student`) — personal portal with attendance percentage (overall and per course),
  fee payment status with downloadable receipts, enrolled courses with grades, and upcoming events.

## Getting started

### 1) Start the Laravel API

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
# configure DB_* in .env (PostgreSQL), then:
php artisan migrate
php artisan db:seed   # optional demo data/accounts
php artisan serve --host=127.0.0.1 --port=8000
```

See [`backend/README.md`](./backend/README.md) for backend details.

### 2) Start the Next.js frontend

```bash
npm install
cp .env.example .env.local   # sets NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
npm run dev                  # http://localhost:3000
```

## Frontend checks

```bash
npm run typecheck
npm run lint
npm run build
```

## Backend API (summary)

The Laravel API lives under `/api` (see `backend/routes/api.php`):

- `POST /api/auth/login` (public) — returns `{ user, token }`
- `POST /api/auth/logout`, `GET /api/auth/session`
- `GET /api/dashboard` (admin)
- `GET|PATCH /api/settings`
- CRUD `/api/students`, `/api/courses`, `/api/events`
- `GET|POST /api/attendance`
- CRUD `/api/payments`
- `GET /api/teacher/workspace`, `GET|POST|DELETE /api/teacher/grades`
- `GET /api/student/portal`
- `GET /api/health`
