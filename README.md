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

The application does not create or mutate demo data during login or page requests. To explicitly
load demo records into the configured database, run:

```bash
SEED_DEMO_DATA=true npm run db:seed:demo
```

This command is opt-in and only seeds an initially empty student/course dataset; on a database with
existing students it may provision demo accounts and missing demo enrollments/grades. Review the
configured `DATABASE_URL` before running it, and do not run demo seeding against production data.
Demo credentials are available only after their accounts have been explicitly seeded.

## Checks

```bash
npm run typecheck
npm run lint
npm run build
```
