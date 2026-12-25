<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Student;
use App\Services\ActivityLogger;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class AttendanceController extends Controller
{
    public function __construct(private ActivityLogger $activityLogger)
    {
    }

    public function index(Request $request)
    {
        $validated = $request->validate([
            'date' => ['nullable', 'string', 'regex:/^\d{4}-\d{2}-\d{2}$/'],
            'courseId' => ['nullable'], // may be "" or number
            'grade' => ['nullable', 'string', 'max:40'],
        ]);

        $user = $request->user();
        $date = $validated['date'] ?? now()->toDateString();
        $requestedCourseId = isset($validated['courseId']) && $validated['courseId'] !== '' ? (int) $validated['courseId'] : 0;
        $grade = trim((string) ($validated['grade'] ?? ''));
        $selectedCourseId = $requestedCourseId;

        $ownedCourses = null;
        if ($user->role === 'teacher') {
            $allCourses = Course::all();
            $ownedCourses = $allCourses->filter(function ($course) use ($user) {
                return mb_strtolower((string) $course->instructor_email) === mb_strtolower((string) $user->email)
                    || mb_strtolower((string) $course->instructor) === mb_strtolower((string) $user->name);
            })->values();
        }

        if (! $selectedCourseId) {
            if ($ownedCourses !== null) {
                $firstCourse = $ownedCourses->first();
            } else {
                $firstCourse = Course::orderBy('id')->first();
            }
            $selectedCourseId = $firstCourse ? (int) $firstCourse->id : 0;
        }

        if (! $selectedCourseId) {
            return response()->json(['data' => [], 'date' => $date, 'courseId' => 0]);
        }

        if ($ownedCourses !== null && ! $ownedCourses->contains(fn ($c) => (int) $c->id === $selectedCourseId)) {
            return response()->json(['error' => 'You can only open the register for your own courses.'], 403);
        }

        $query = Student::query()
            ->select([
                'students.id',
                'students.student_id',
                'students.first_name',
                'students.last_name',
                'students.grade',
                'students.section',
                'students.avatar_color',
                'attendance.id as attendance_id',
                'attendance.status as attendance_status',
                'attendance.note as attendance_note',
            ])
            ->join('enrollments', function ($join) use ($selectedCourseId) {
                $join->on('enrollments.student_id', '=', 'students.id')
                    ->where('enrollments.course_id', '=', $selectedCourseId)
                    ->where('enrollments.status', '=', 'enrolled');
            })
            ->leftJoin('attendance', function ($join) use ($selectedCourseId, $date) {
                $join->on('attendance.student_id', '=', 'students.id')
                    ->where('attendance.course_id', '=', $selectedCourseId)
                    ->where('attendance.attendance_date', '=', $date);
            })
            ->where('students.status', 'active');

        if ($grade !== '') {
            $query->where('students.grade', $grade);
        }

        $rows = $query->orderBy('students.first_name')->get();

        $data = $rows->map(function ($row) {
            return [
                'id' => (int) $row->id,
                'studentId' => $row->student_id,
                'firstName' => $row->first_name,
                'lastName' => $row->last_name,
                'grade' => $row->grade,
                'section' => $row->section,
                'avatarColor' => $row->avatar_color,
                'attendanceId' => $row->attendance_id ? (int) $row->attendance_id : null,
                'status' => $row->attendance_status ?? 'present',
                'note' => $row->attendance_note ?? '',
            ];
        })->values()->all();

        return response()->json([
            'data' => $data,
            'date' => $date,
            'courseId' => $selectedCourseId,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'courseId' => ['required', 'integer', 'min:1'],
            'date' => ['required', 'string', 'regex:/^\d{4}-\d{2}-\d{2}$/'],
            'records' => ['required', 'array', 'min:1', 'max:500'],
            'records.*.studentId' => ['required', 'integer', 'min:1'],
            'records.*.status' => ['required', 'string', Rule::in(['present', 'late', 'absent', 'excused'])],
            'records.*.note' => ['nullable', 'string', 'max:2000'],
        ]);

        $user = $request->user();
        $courseId = (int) $validated['courseId'];
        $attendanceDate = $validated['date'];
        $records = $validated['records'];

        // Ensure no duplicate studentIds
        $studentIds = array_map(fn ($r) => (int) $r['studentId'], $records);
        if (count($studentIds) !== count(array_unique($studentIds))) {
            return response()->json([
                'error' => 'Invalid request data.',
                'details' => [['path' => 'records', 'message' => 'Duplicate student records are not allowed.']],
            ], 422);
        }

        if ($user->role === 'teacher') {
            $owned = Course::all();
            $allowed = $owned->contains(function ($course) use ($courseId, $user) {
                return (int) $course->id === $courseId
                    && (mb_strtolower((string) $course->instructor_email) === mb_strtolower((string) $user->email)
                        || mb_strtolower((string) $course->instructor) === mb_strtolower((string) $user->name));
            });
            if (! $allowed) {
                return response()->json(['error' => 'You can only save attendance for your own courses.'], 403);
            }
        }

        $enrolled = Enrollment::query()
            ->where('course_id', $courseId)
            ->where('status', 'enrolled')
            ->whereIn('student_id', $studentIds)
            ->pluck('student_id');

        if ($enrolled->count() !== count(array_unique($studentIds))) {
            return response()->json(['error' => 'Attendance can only be recorded for students enrolled in this course.'], 403);
        }

        $now = now();
        $rows = array_map(function ($record) use ($courseId, $attendanceDate, $now) {
            return [
                'student_id' => (int) $record['studentId'],
                'course_id' => $courseId,
                'attendance_date' => $attendanceDate,
                'status' => $record['status'],
                'note' => (string) ($record['note'] ?? ''),
                'created_at' => $now,
            ];
        }, $records);

        DB::table('attendance')->upsert(
            $rows,
            ['student_id', 'course_id', 'attendance_date'],
            ['status', 'note']
        );

        $course = Course::find($courseId);
        $this->activityLogger->log(
            'attendance',
            'Attendance saved',
            count($rows).' records were saved for '.($course?->name ?? 'course')." on {$attendanceDate}."
        );

        return response()->json(['success' => true, 'saved' => count($rows)]);
    }
}
