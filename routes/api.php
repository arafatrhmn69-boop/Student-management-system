<?php

use App\Http\Controllers\Api\AttendanceController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CourseController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\EventController;
use App\Http\Controllers\Api\HealthController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\SettingsController;
use App\Http\Controllers\Api\StudentController;
use App\Http\Controllers\Api\StudentPortalController;
use App\Http\Controllers\Api\TeacherGradeController;
use App\Http\Controllers\Api\TeacherWorkspaceController;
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
*/
Route::middleware('auth:sanctum')->group(function () {
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/auth/session', [AuthController::class, 'session']);

    // Dashboard (admin)
    Route::get('/dashboard', [DashboardController::class, 'index'])->middleware('role:admin');

    // Settings
    Route::get('/settings', [SettingsController::class, 'show'])->middleware('role:admin,teacher,student');
    Route::patch('/settings', [SettingsController::class, 'update'])->middleware('role:admin');

    // Students
    Route::get('/students', [StudentController::class, 'index'])->middleware('role:admin,teacher,student');
    Route::post('/students', [StudentController::class, 'store'])->middleware('role:admin');
    Route::get('/students/{id}', [StudentController::class, 'show'])->middleware('role:admin,teacher,student');
    Route::patch('/students/{id}', [StudentController::class, 'update'])->middleware('role:admin');
    Route::delete('/students/{id}', [StudentController::class, 'destroy'])->middleware('role:admin');

    // Courses
    Route::get('/courses', [CourseController::class, 'index'])->middleware('role:admin,teacher,student');
    Route::post('/courses', [CourseController::class, 'store'])->middleware('role:admin');
    Route::patch('/courses/{id}', [CourseController::class, 'update'])->middleware('role:admin');
    Route::delete('/courses/{id}', [CourseController::class, 'destroy'])->middleware('role:admin');

    // Attendance
    Route::get('/attendance', [AttendanceController::class, 'index'])->middleware('role:admin,teacher');
    Route::post('/attendance', [AttendanceController::class, 'store'])->middleware('role:admin,teacher');

    // Payments
    Route::get('/payments', [PaymentController::class, 'index'])->middleware('role:admin');
    Route::post('/payments', [PaymentController::class, 'store'])->middleware('role:admin');
    Route::patch('/payments/{id}', [PaymentController::class, 'update'])->middleware('role:admin');
    Route::delete('/payments/{id}', [PaymentController::class, 'destroy'])->middleware('role:admin');

    // Events
    Route::get('/events', [EventController::class, 'index'])->middleware('role:admin,teacher,student');
    Route::post('/events', [EventController::class, 'store'])->middleware('role:admin');
    Route::patch('/events/{id}', [EventController::class, 'update'])->middleware('role:admin');
    Route::delete('/events/{id}', [EventController::class, 'destroy'])->middleware('role:admin');

    // Teacher workspace & grades
    Route::get('/teacher/workspace', [TeacherWorkspaceController::class, 'show'])->middleware('role:teacher,admin');
    Route::get('/teacher/grades', [TeacherGradeController::class, 'index'])->middleware('role:teacher,admin');
    Route::post('/teacher/grades', [TeacherGradeController::class, 'store'])->middleware('role:teacher,admin');
    Route::delete('/teacher/grades/{id}', [TeacherGradeController::class, 'destroy'])->middleware('role:teacher,admin');
    // Backward-compatible (query param id) support:
    Route::delete('/teacher/grades', [TeacherGradeController::class, 'destroy'])->middleware('role:teacher,admin');

    // Student portal
    Route::get('/student/portal', [StudentPortalController::class, 'show'])->middleware('role:student');
});
