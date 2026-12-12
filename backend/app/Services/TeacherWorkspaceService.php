<?php

namespace App\Services;

use App\Models\Attendance;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Event;
use App\Models\Grade;
use Carbon\Carbon;

class TeacherWorkspaceService
{
    public function __construct(private DashboardService $dashboardService)
    {
    }

    public function getTeacherWorkspace(string $email, string $name): array
    {
        $today = Carbon::now()->toDateString();

        $courseRows = Course::orderBy('id')->get();
        $attendanceRows = Attendance::all();
        $gradeRows = Grade::all();
        $enrollmentRows = Enrollment::all();
        $eventRows = Event::orderBy('event_date')->get();

        $normalizedEmail = mb_strtolower($email);
        $normalizedName = mb_strtolower($name);

        $assigned = $courseRows->filter(function ($course) use ($normalizedEmail, $normalizedName) {
            return mb_strtolower((string) $course->instructor_email) === $normalizedEmail
                || mb_strtolower((string) $course->instructor) === $normalizedName;
        })->values();

        $assignedIds = $assigned->pluck('id')->all();
        $assignedIdSet = collect($assignedIds)->flip();

        $assignedEnrollments = $enrollmentRows->filter(function ($row) use ($assignedIdSet) {
            return $assignedIdSet->has($row->course_id) && $row->status === 'enrolled';
        })->values();

        $enrolledIds = $assignedEnrollments->pluck('student_id')->unique()->values();

        $courseSummaries = $assigned->map(function ($course) use ($attendanceRows, $gradeRows, $assignedEnrollments) {
            $courseAttendance = $attendanceRows->where('course_id', $course->id)->values();
            $courseGrades = $gradeRows->where('course_id', $course->id)->values();
            $average = $courseGrades->count() > 0
                ? round(($courseGrades->sum(fn ($row) => $row->score / max((int) $row->max_score, 1)) / $courseGrades->count()) * 1000) / 10
                : 0.0;
            $studentCount = $assignedEnrollments->where('course_id', $course->id)->count();

            return [
                'id' => $course->id,
                'name' => $course->name,
                'code' => $course->code,
                'instructor' => $course->instructor,
                'instructorEmail' => $course->instructor_email,
                'color' => $course->color,
                'credits' => (int) $course->credits,
                'schedule' => $course->schedule,
                'room' => $course->room,
                'capacity' => (int) $course->capacity,
                'enrolled' => $studentCount,
                'status' => $course->status,
                'description' => $course->description ?? '',
                'createdAt' => $course->created_at?->toISOString(),
                'studentCount' => $studentCount,
                'attendanceRate' => $this->attendanceRateOf($courseAttendance),
                'gradedCount' => $courseGrades->pluck('student_id')->unique()->count(),
                'averageScore' => $average,
            ];
        })->values()->all();

        $rosterSize = $enrolledIds->count();
        $assignedAttendance = $attendanceRows->whereIn('course_id', $assignedIds)->values();
        $assignedGrades = $gradeRows->whereIn('course_id', $assignedIds)->values();
        $gradedStudents = $assignedGrades->pluck('student_id')->unique()->count();

        return [
            'courses' => $courseSummaries,
            'stats' => [
                'courses' => $assigned->count(),
                'students' => $rosterSize,
                'attendanceRate' => $this->attendanceRateOf($assignedAttendance),
                'gradesRecorded' => $assignedGrades->count(),
                'pendingGrades' => max(0, $rosterSize * 3 - $gradedStudents * 3),
            ],
            'todayAttendance' => $assigned->map(function ($course) use ($attendanceRows, $assignedEnrollments, $today) {
                $taken = $attendanceRows->filter(function ($row) use ($course, $today) {
                    return (int) $row->course_id === (int) $course->id && $row->attendance_date === $today;
                })->count();

                return [
                    'courseId' => $course->id,
                    'courseName' => $course->name,
                    'taken' => $taken,
                    'total' => $assignedEnrollments->where('course_id', $course->id)->count(),
                ];
            })->values()->all(),
            // Activity descriptions may contain records belonging to other students; do not expose globally scoped entries in teacher workspaces.
            'recentActivity' => [],
            'upcomingEvents' => $eventRows
                ->filter(fn ($event) => $event->event_date >= $today)
                ->take(4)
                ->values()
                ->map(fn ($event) => $this->dashboardService->serializeEvent($event))
                ->all(),
        ];
    }

    /**
     * @param  \Illuminate\Support\Collection<int, mixed>  $rows
     */
    public function attendanceRateOf($rows): float
    {
        $count = $rows->count();
        if ($count === 0) {
            return 0.0;
        }
        $attended = $rows->filter(fn ($row) => $row->status === 'present' || $row->status === 'late')->count();
        return round(($attended / $count) * 1000) / 10;
    }
}
