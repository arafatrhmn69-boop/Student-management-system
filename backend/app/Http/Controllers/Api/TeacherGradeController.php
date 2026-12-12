<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Grade;
use App\Models\Student;
use App\Services\ActivityLogger;
use App\Services\DashboardService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TeacherGradeController extends Controller
{
    public function __construct(
        private DashboardService $dashboardService,
        private ActivityLogger $activityLogger,
    ) {
    }

    public function index(Request $request)
    {
        $user = $request->user();
        $courseId = (int) $request->query('courseId', 0);
        $term = trim((string) $request->query('term', 'Term 1'));
        if ($term === '') {
            $term = 'Term 1';
        }

        $owned = $this->teacherCourses($user->email, $user->name);

        if ($courseId && ! $owned->contains(fn ($row) => (int) $row->id === $courseId)) {
            return response()->json(['error' => 'You can only access grades for your own courses.'], 403);
        }

        $course = $courseId
            ? $owned->firstWhere('id', $courseId)
            : $owned->first();

        if (! $course) {
            return response()->json(['error' => 'You do not have any assigned courses yet.'], 404);
        }

        $enrollmentRows = Enrollment::query()
            ->where('course_id', $course->id)
            ->where('status', 'enrolled')
            ->get();

        $enrolledIds = $enrollmentRows->pluck('student_id')->unique()->values();

        $roster = Student::query()
            ->select(['students.id', 'students.student_id', 'students.first_name', 'students.last_name', 'students.email', 'students.grade', 'students.section', 'students.avatar_color'])
            ->join('enrollments', function ($join) use ($course) {
                $join->on('enrollments.student_id', '=', 'students.id')
                    ->where('enrollments.course_id', '=', $course->id)
                    ->where('enrollments.status', '=', 'enrolled');
            })
            ->where('students.status', 'active')
            ->orderBy('students.first_name')
            ->get();

        $gradeRows = Grade::query()
            ->where('course_id', $course->id)
            ->where('term', $term)
            ->get();

        $attendanceRows = Attendance::query()
            ->where('course_id', $course->id)
            ->get();

        $data = $roster->map(function ($student) use ($gradeRows, $attendanceRows) {
            $studentGrades = $gradeRows->where('student_id', $student->id)->values();
            $average = $studentGrades->count() > 0
                ? round(($studentGrades->sum(fn ($row) => $row->score / max((int) $row->max_score, 1)) / $studentGrades->count()) * 1000) / 10
                : null;

            $studentAttendance = $attendanceRows->where('student_id', $student->id)->values();
            $attended = $studentAttendance->filter(fn ($row) => $row->status === 'present' || $row->status === 'late')->count();

            return [
                'id' => (int) $student->id,
                'studentId' => $student->student_id,
                'firstName' => $student->first_name,
                'lastName' => $student->last_name,
                'email' => $student->email,
                'grade' => $student->grade,
                'section' => $student->section,
                'avatarColor' => $student->avatar_color,
                'average' => $average,
                'attendanceRate' => $studentAttendance->count() > 0
                    ? (int) round(($attended / $studentAttendance->count()) * 100)
                    : 0,
                'grades' => $studentGrades->map(fn ($row) => [
                    'id' => (int) $row->id,
                    'assignment' => $row->assignment,
                    'score' => (int) $row->score,
                    'maxScore' => (int) $row->max_score,
                    'feedback' => $row->feedback ?? '',
                    'term' => $row->term,
                ])->values()->all(),
            ];
        })->values()->all();

        return response()->json([
            'course' => $this->dashboardService->serializeCourse($course),
            'courses' => $owned->map(fn ($row) => [
                'id' => (int) $row->id,
                'name' => $row->name,
                'code' => $row->code,
            ])->values()->all(),
            'term' => $term,
            'data' => $data,
        ]);
    }

    public function store(Request $request)
    {
        $user = $request->user();
        $body = $request->all();

        $courseId = (int) ($body['courseId'] ?? 0);
        $studentId = (int) ($body['studentId'] ?? 0);
        $assignment = trim((string) ($body['assignment'] ?? ''));
        $maxScore = max(1, (int) ($body['maxScore'] ?? 100));
        $score = (int) ($body['score'] ?? 0);
        // Frontend may send decimal scores; accept numeric
        if (isset($body['score']) && is_numeric($body['score'])) {
            $score = (int) round((float) $body['score']);
        }
        if (isset($body['maxScore']) && is_numeric($body['maxScore'])) {
            $maxScore = max(1, (int) round((float) $body['maxScore']));
        }
        $term = trim((string) ($body['term'] ?? 'Term 1'));
        if ($term === '') $term = 'Term 1';
        $feedback = trim((string) ($body['feedback'] ?? ''));

        if (! $courseId || ! $studentId || $assignment === '') {
            return response()->json(['error' => 'Course, student, and assignment are required.'], 400);
        }

        // Validate score range (use raw numeric check)
        $rawScore = isset($body['score']) && is_numeric($body['score']) ? (float) $body['score'] : null;
        if ($rawScore === null || $rawScore < 0 || $rawScore > $maxScore) {
            return response()->json(['error' => "Score must be between 0 and {$maxScore}."], 400);
        }
        $score = (int) round($rawScore);

        $owned = $this->teacherCourses($user->email, $user->name);
        if ($user->role === 'teacher' && ! $owned->contains(fn ($course) => (int) $course->id === $courseId)) {
            return response()->json(['error' => 'You can only grade your own courses.'], 403);
        }

        $student = Student::find($studentId);
        if (! $student) {
            return response()->json(['error' => 'Student not found.'], 404);
        }

        $enrollment = Enrollment::query()
            ->where('student_id', $studentId)
            ->where('course_id', $courseId)
            ->where('status', 'enrolled')
            ->first();

        if (! $enrollment) {
            return response()->json(['error' => 'Grades can only be recorded for students enrolled in this course.'], 403);
        }

        $existing = Grade::query()
            ->where('student_id', $studentId)
            ->where('course_id', $courseId)
            ->where('assignment', $assignment)
            ->where('term', $term)
            ->first();

        if ($existing) {
            $existing->fill([
                'score' => $score,
                'max_score' => $maxScore,
                'feedback' => $feedback,
                'recorded_by' => $user->name,
            ]);
            $existing->save();
            $saved = $existing->fresh();
        } else {
            $saved = Grade::create([
                'student_id' => $studentId,
                'course_id' => $courseId,
                'assignment' => $assignment,
                'score' => $score,
                'max_score' => $maxScore,
                'term' => $term,
                'feedback' => $feedback,
                'recorded_by' => $user->name,
            ]);
        }

        $course = Course::find($courseId);
        $this->activityLogger->log(
            'course',
            'Grade recorded',
            $user->name." recorded {$score}/{$maxScore} for {$student->first_name} {$student->last_name} in ".($course?->name ?? 'a course').'.'
        );

        return response()->json($this->serializeGrade($saved));
    }

    public function destroy(Request $request, ?string $id = null)
    {
        $user = $request->user();
        // Support both RESTful /teacher/grades/{id} and legacy ?id= query param
        $gradeId = $id ? (int) $id : (int) $request->query('id', 0);
        if (! $gradeId) {
            return response()->json(['error' => 'Grade id is required.'], 400);
        }

        $existing = Grade::find($gradeId);
        if (! $existing) {
            return response()->json(['error' => 'Grade not found.'], 404);
        }

        $owned = $this->teacherCourses($user->email, $user->name);
        if ($user->role === 'teacher' && ! $owned->contains(fn ($course) => (int) $course->id === (int) $existing->course_id)) {
            return response()->json(['error' => 'You can only edit your own courses.'], 403);
        }

        $existing->delete();

        return response()->json(['success' => true]);
    }

    private function teacherCourses(string $email, string $name)
    {
        $normalizedEmail = mb_strtolower($email);
        $normalizedName = mb_strtolower($name);
        return Course::all()->filter(function ($course) use ($normalizedEmail, $normalizedName) {
            return mb_strtolower((string) $course->instructor_email) === $normalizedEmail
                || mb_strtolower((string) $course->instructor) === $normalizedName;
        })->values();
    }

    private function serializeGrade(Grade $grade): array
    {
        return [
            'id' => $grade->id,
            'studentId' => (int) $grade->student_id,
            'courseId' => (int) $grade->course_id,
            'assignment' => $grade->assignment,
            'score' => (int) $grade->score,
            'maxScore' => (int) $grade->max_score,
            'term' => $grade->term,
            'feedback' => $grade->feedback ?? '',
            'recordedBy' => $grade->recorded_by ?? '',
            'createdAt' => $grade->created_at?->toISOString(),
            'updatedAt' => $grade->updated_at?->toISOString(),
        ];
    }
}
