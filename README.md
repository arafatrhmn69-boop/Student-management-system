# Northstar — Student Management System

A Next.js + PostgreSQL school workspace with a complete role-based authentication system.
Administrators, teachers, and students each get a purpose-built dashboard behind a single,
signed-in session.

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

## Authentication design

- `POST /api/auth/login` verifies the bcrypt password hash (`bcryptjs`) and the selected role tab,
  then sets an HMAC-SHA256–signed, `httpOnly` session cookie (`src/lib/session.ts`).
- `POST /api/auth/logout` clears the cookie; the “Sign out” menu item calls it and redirects to
  `/login?signedOut=1`.
- `src/proxy.ts` keeps visitors without a session out of the dashboards, `/` routes each session to
  its role home, and every role dashboard re-checks the signed token server-side (and redirects a
  user who opens another role's URL back to their own).
- API routes call `authorize([roles])` and return `401`/`403` as appropriate; teachers are further
  limited to courses where they are the assigned instructor.

Set `AUTH_SECRET` in the environment to sign sessions with your own secret
(a development fallback is used when it is unset).

## Data model additions

`drizzle/0001_role_based_auth.sql` adds `auth_users` (accounts + roles, optionally linked to a
student record), `enrollments` (student ↔ course), and `grades` (assessments with feedback).

## Getting started

```bash
npm install
cp .env.example .env          # or set DATABASE_URL / AUTH_SECRET yourself
npm run db:migrate            # apply drizzle migrations
npm run dev                   # http://localhost:3000
```

Demo data (students, courses, attendance history, enrollments, grades, and the logins above) is
seeded automatically on first request. If an older database already contains students but no
accounts, the demo accounts are provisioned on demand so sign-in still works.

## Checks

```bash
npm run typecheck
npm run lint
npm run build
```
