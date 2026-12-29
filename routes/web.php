<?php

use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| SPA entry point
|--------------------------------------------------------------------------
| Northstar serves a single React (Vite) application through app.blade.php.
| All page routes — /admin, /teacher, /student, /login and deep links such as
| /admin?view=users or /admin?view=students — are handled by this catch-all
| so the React Router can take over on the client.
|
| The feature endpoints that back those screens live in routes/api.php and are
| consumed over AJAX (Bearer token via Sanctum):
|
|   User management      GET|POST /api/users
|                        PATCH    /api/users/{id}
|                        PATCH    /api/users/{id}/status
|                        POST     /api/users/{id}/reset-password
|                        DELETE   /api/users/{id}
|   Roles & permissions  GET      /api/permissions
|                        PATCH    /api/permissions/{role}
|   Inline cell editing  PATCH    /api/students/{id}/inline-update
|
| The negative lookahead keeps /api/* out of the SPA fallback.
*/
Route::view('/{any?}', 'app')
    ->where('any', '^(?!api(?:/|$)).*');
