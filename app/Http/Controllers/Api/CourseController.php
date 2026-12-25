<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Course;
use App\Models\Enrollment;
use App\Services\ActivityLogger;
use App\Services\DashboardService;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class CourseController extends Controller
{
    public function __construct(
        private DashboardService $dashboardService,
        private ActivityLogger $activityLogger,
    ) {
    }

    public function index(Request $request)
    {
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:120'],
            'status' => ['nullable', 'string', Rule::in(['', 'active', 'inactive', 'archived'])],
        ]);

        $user = $request->user();
        $search = trim((string) ($validated['search'] ?? ''));
        $status = (string) ($validated['status'] ?? '');

        $query = Course::query();

        if ($search !== '') {
            $like = '%'.$search.'%';
            $query->where(function ($q) use ($like) {
                $q->where('name', 'ilike', $like)
                  ->orWhere('code', 'ilike', $like)
                  ->orWhere('instructor', 'ilike', $like);
            });
        }

        if ($status !== '') {
            $query->where('status', $status);
        }

        if ($user->role === 'teacher') {
            $query->where(function ($q) use ($user) {
                $q->where('instructor_email', $user->email)
                  ->orWhere('instructor', $user->name);
            });
        } elseif ($user->role === 'student') {
            if (! $user->student_id) {
                return response()->json(['data' => [], 'total' => 0]);
            }
            $ids = Enrollment::query()
                ->where('student_id', $user->student_id)
                ->where('status', 'enrolled')
                ->pluck('course_id');

            if ($ids->isEmpty()) {
                return response()->json(['data' => [], 'total' => 0]);
            }

            $query->whereIn('id', $ids);
        }

        $rows = $query->orderBy('id')->get();
        $total = $rows->count();

        $enrollmentCounts = Enrollment::query()
            ->select('course_id', DB::raw('count(*) as value'))
            ->where('status', 'enrolled')
            ->groupBy('course_id')
            ->pluck('value', 'course_id');

        $data = $rows->map(function ($course) use ($enrollmentCounts) {
            return $this->dashboardService->serializeCourse($course, (int) ($enrollmentCounts[$course->id] ?? 0));
        })->values()->all();

        return response()->json([
            'data' => $data,
            'total' => $total,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $this->validateCourse($request);

        $name = trim((string) $validated['name']);
        $code = mb_strtoupper(trim((string) $validated['code']));
        $instructor = trim((string) $validated['instructor']);
        $instructorEmail = trim((string) ($validated['instructorEmail'] ?? ''));
        if ($instructorEmail === '') {
            $slug = preg_replace('/[^a-z]+/', '.', mb_strtolower($instructor));
            $slug = trim((string) $slug, '.');
            $instructorEmail = $slug.'@northstar.edu';
        }

        try {
            $course = Course::create([
                'name' => $name,
                'code' => $code,
                'instructor' => $instructor,
                'instructor_email' => $instructorEmail,
                'color' => (string) ($validated['color'] ?? 'violet'),
                'credits' => (int) ($validated['credits'] ?? 3),
                'schedule' => (string) ($validated['schedule'] ?? 'Schedule to be announced'),
                'room' => (string) ($validated['room'] ?? 'Room TBA'),
                'capacity' => (int) ($validated['capacity'] ?? 40),
                'enrolled' => 0,
                'status' => (string) ($validated['status'] ?? 'active'),
                'description' => (string) ($validated['description'] ?? ''),
            ]);
        } catch (QueryException $e) {
            $message = $e->getMessage();
            $unique = str_contains($message, 'duplicate') || str_contains($message, 'unique') || str_contains($message, 'Unique');
            if ($unique) {
                return response()->json(['error' => 'A course with this code already exists.'], 409);
            }
            return response()->json(['error' => 'Unable to create course.'], 500);
        }

        $this->activityLogger->log('course', 'New course created', "{$course->name} ({$course->code}) was added to the curriculum.");

        return response()->json($this->dashboardService->serializeCourse($course), 201);
    }

    public function update(Request $request, string $id)
    {
        $courseId = $this->parseId($id);
        if (! $courseId) {
            return response()->json(['error' => 'Course not found.'], 404);
        }

        $validated = $this->validateCourse($request, true);
        if (empty($validated)) {
            return response()->json(['error' => 'Provide at least one course field to update.'], 422);
        }

        $course = Course::find($courseId);
        if (! $course) {
            return response()->json(['error' => 'Course not found.'], 404);
        }

        $map = [
            'name' => 'name',
            'code' => 'code',
            'instructor' => 'instructor',
            'instructorEmail' => 'instructor_email',
            'color' => 'color',
            'credits' => 'credits',
            'schedule' => 'schedule',
            'room' => 'room',
            'capacity' => 'capacity',
            'status' => 'status',
            'description' => 'description',
        ];

        $updates = [];
        foreach ($map as $input => $column) {
            if (array_key_exists($input, $validated)) {
                $value = $validated[$input];
                if ($input === 'code') $value = mb_strtoupper(trim((string) $value));
                if ($input === 'name' || $input === 'instructor' || $input === 'schedule' || $input === 'room' || $input === 'description') $value = is_string($value) ? trim($value) : $value;
                $updates[$column] = $value;
            }
        }

        try {
            $course->fill($updates);
            $course->save();
        } catch (QueryException $e) {
            $message = $e->getMessage();
            $unique = str_contains($message, 'duplicate') || str_contains($message, 'unique') || str_contains($message, 'Unique');
            if ($unique) {
                return response()->json(['error' => 'This course code is already in use.'], 409);
            }
            return response()->json(['error' => 'Unable to update course.'], 500);
        }

        $this->activityLogger->log('course', 'Course updated', "{$course->name} details were updated.");

        return response()->json($this->dashboardService->serializeCourse($course));
    }

    public function destroy(Request $request, string $id)
    {
        $courseId = $this->parseId($id);
        if (! $courseId) {
            return response()->json(['error' => 'Course not found.'], 404);
        }

        $course = Course::find($courseId);
        if (! $course) {
            return response()->json(['error' => 'Course not found.'], 404);
        }

        $name = $course->name;
        $course->delete();

        $this->activityLogger->log('course', 'Course removed', "{$name} was removed from the curriculum.");

        return response()->json(['success' => true]);
    }

    private function validateCourse(Request $request, bool $partial = false): array
    {
        $required = $partial ? 'sometimes' : 'required';
        $optional = $partial ? 'sometimes' : 'nullable';

        return $request->validate([
            'name' => [$required, 'string', 'max:120'],
            'code' => [$required, 'string', 'max:24'],
            'instructor' => [$required, 'string', 'max:120'],
            'instructorEmail' => [$optional, 'nullable', 'string', 'max:160'], // allow empty string as in Next
            'color' => [$optional, 'string', Rule::in(['violet', 'blue', 'green', 'amber', 'rose', 'cyan'])],
            'credits' => [$optional, 'integer', 'min:1', 'max:30'],
            'schedule' => [$optional, 'string', 'max:120'],
            'room' => [$optional, 'string', 'max:60'],
            'capacity' => [$optional, 'integer', 'min:1', 'max:10000'],
            'status' => [$optional, 'string', Rule::in(['active', 'inactive', 'archived'])],
            'description' => [$optional, 'string', 'max:10000'],
        ]);
    }

    private function parseId(string $id): ?int
    {
        if (! preg_match('/^[1-9]\d{0,9}$/', $id)) {
            return null;
        }
        $value = (int) $id;
        return $value > 0 ? $value : null;
    }
}
