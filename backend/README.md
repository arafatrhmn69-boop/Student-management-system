# Northstar Backend (Laravel API)

Laravel REST API for the Northstar Student Management System. This backend owns the database, authentication, and business logic; the Next.js frontend in the repository root consumes it over HTTP.

## Requirements

- PHP 8.2+
- Composer
- PostgreSQL

## Setup

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
```

Configure PostgreSQL in `.env` (defaults match the original project):

```env
DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=app_db
DB_USERNAME=postgres
DB_PASSWORD=postgres
```

Run migrations and (optionally) seed demo data:

```bash
php artisan migrate
php artisan db:seed
```

Start the API:

```bash
php artisan serve --host=127.0.0.1 --port=8000
```

The frontend expects the API at `http://127.0.0.1:8000` by default (`NEXT_PUBLIC_API_URL`).

## Demo accounts (after seeding)

| Role    | Email                     | Password     |
|---------|---------------------------|--------------|
| Admin   | admin@northstar.edu       | admin123     |
| Teacher | teacher@northstar.edu     | teacher123   |
| Student | student@northstar.edu     | student123   |

## Auth

- `POST /api/auth/login` returns `{ user, token }` (Sanctum personal access token).
- Send `Authorization: Bearer <token>` on subsequent requests.
- `POST /api/auth/logout` revokes the current token.

## Notes

- CORS allows `http://localhost:3000` and `http://127.0.0.1:3000` (configure `FRONTEND_URL`).
- Migrations mirror the original Drizzle/PostgreSQL schema (same table/column names).
