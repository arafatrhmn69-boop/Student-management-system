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
