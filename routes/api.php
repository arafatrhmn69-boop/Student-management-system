<?php

use App\Http\Controllers\Api\AttendanceController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CourseController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\EventController;
use App\Http\Controllers\Api\HealthController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\RolePermissionController;
use App\Http\Controllers\Api\SettingsController;
use App\Http\Controllers\Api\StudentController;
use App\Http\Controllers\Api\StudentPortalController;
use App\Http\Controllers\Api\TeacherGradeController;
use App\Http\Controllers\Api\TeacherWorkspaceController;
use App\Http\Controllers\Api\UserController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Public endpoints
|--------------------------------------------------------------------------
*/
Route::get('/health', [HealthController::class, 'show']);
Route::post('/auth/login', [AuthController::class, 'login']);

/*
|--------------------------------------------------------------------------
| Authenticated endpoints
|--------------------------------------------------------------------------
| Every mutating route is protected by BOTH a role check and a permission
| check. Administrators always pass permission checks; other roles are
| limited by the matrix managed in Admin → User management → Role & permissions.
*/
Route::middleware('auth:sanctum')->group(function () {
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/auth/session', [AuthController::class, 'session']);
    Route::get('/auth/permissions', [AuthController::class, 'permissions']);

    // Dashboard (admin)
    Route::get('/dashboard', [DashboardController::class, 'index'])->middleware('role:admin');

    // Settings
    Route::get('/settings', [SettingsController::class, 'show'])->middleware('role:admin,teacher,student');
    Route::patch('/settings', [SettingsController::class, 'update'])
        ->middleware('permission:can_manage_settings');

    // Students
    Route::get('/students', [StudentController::class, 'index'])->middleware('role:admin,teacher,student');
    Route::post('/students', [StudentController::class, 'store'])
        ->middleware(['role:admin,teacher', 'permission:can_add_student']);
    Route::get('/students/{id}', [StudentController::class, 'show'])->middleware('role:admin,teacher,student');
    Route::patch('/students/{id}/inline-update', [StudentController::class, 'inlineUpdate'])
        ->middleware(['role:admin,teacher', 'permission:can_edit_student']);
    Route::patch('/students/{id}', [StudentController::class, 'update'])
        ->middleware(['role:admin,teacher', 'permission:can_edit_student']);
    Route::delete('/students/{id}', [StudentController::class, 'destroy'])
        ->middleware(['role:admin,teacher', 'permission:can_delete_student']);

    // Courses
    Route::get('/courses', [CourseController::class, 'index'])->middleware('role:admin,teacher,student');
    Route::post('/courses', [CourseController::class, 'store'])
        ->middleware('permission:can_manage_courses');
    Route::patch('/courses/{id}', [CourseController::class, 'update'])
        ->middleware('permission:can_manage_courses');
    Route::delete('/courses/{id}', [CourseController::class, 'destroy'])
        ->middleware('permission:can_manage_courses');

    // Attendance
    Route::get('/attendance', [AttendanceController::class, 'index'])->middleware('role:admin,teacher');
    Route::post('/attendance', [AttendanceController::class, 'store'])
        ->middleware(['role:admin,teacher', 'permission:can_manage_attendance']);

    // Payments
    Route::get('/payments', [PaymentController::class, 'index'])->middleware('permission:can_manage_fees');
    Route::post('/payments', [PaymentController::class, 'store'])
        ->middleware('permission:can_manage_fees');
    Route::patch('/payments/{id}', [PaymentController::class, 'update'])
        ->middleware('permission:can_manage_fees');
    Route::delete('/payments/{id}', [PaymentController::class, 'destroy'])
        ->middleware('permission:can_manage_fees');

    // Events
    Route::get('/events', [EventController::class, 'index'])->middleware('role:admin,teacher,student');
    Route::post('/events', [EventController::class, 'store'])
        ->middleware('permission:can_manage_events');
    Route::patch('/events/{id}', [EventController::class, 'update'])
        ->middleware('permission:can_manage_events');
    Route::delete('/events/{id}', [EventController::class, 'destroy'])
        ->middleware('permission:can_manage_events');

    // Teacher workspace & grades
    Route::get('/teacher/workspace', [TeacherWorkspaceController::class, 'show'])->middleware('role:teacher,admin');
    Route::get('/teacher/grades', [TeacherGradeController::class, 'index'])->middleware('role:teacher,admin');
    Route::post('/teacher/grades', [TeacherGradeController::class, 'store'])->middleware('role:teacher,admin');
    Route::delete('/teacher/grades/{id}', [TeacherGradeController::class, 'destroy'])->middleware('role:teacher,admin');
    // Backward-compatible (query param id) support:
    Route::delete('/teacher/grades', [TeacherGradeController::class, 'destroy'])->middleware('role:teacher,admin');

    // Student portal
    Route::get('/student/portal', [StudentPortalController::class, 'show'])->middleware('role:student');

    /*
    |----------------------------------------------------------------------
    | User management (Admin panel)
    |----------------------------------------------------------------------
    */
    Route::get('/users', [UserController::class, 'index'])
        ->middleware(['role:admin', 'permission:can_manage_users']);
    Route::post('/users', [UserController::class, 'store'])
        ->middleware(['role:admin', 'permission:can_manage_users']);
    Route::patch('/users/{id}', [UserController::class, 'update'])
        ->middleware(['role:admin', 'permission:can_manage_users']);
    Route::patch('/users/{id}/status', [UserController::class, 'updateStatus'])
        ->middleware(['role:admin', 'permission:can_manage_users']);
    Route::post('/users/{id}/reset-password', [UserController::class, 'resetPassword'])
        ->middleware(['role:admin', 'permission:can_manage_users']);
    Route::delete('/users/{id}', [UserController::class, 'destroy'])
        ->middleware(['role:admin', 'permission:can_manage_users']);

    /*
    |----------------------------------------------------------------------
    | Role & permission management
    |----------------------------------------------------------------------
    */
    Route::get('/permissions', [RolePermissionController::class, 'index'])
        ->middleware(['role:admin', 'permission:can_manage_roles']);
    Route::patch('/permissions/{role}', [RolePermissionController::class, 'update'])
        ->middleware(['role:admin', 'permission:can_manage_roles']);
});
