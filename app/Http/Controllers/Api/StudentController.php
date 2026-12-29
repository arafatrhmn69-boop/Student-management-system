<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Student;
use App\Services\ActivityLogger;
use App\Services\DashboardService;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class StudentController extends Controller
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
            'grade' => ['nullable', 'string', 'max:40'],
            'status' => ['nullable', 'string', Rule::in(['', 'active', 'inactive', 'graduated', 'transferred'])],
            'page' => ['nullable', 'integer', 'min:1', 'max:1000000'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $user = $request->user();
        $search = trim((string) ($validated['search'] ?? ''));
        $grade = trim((string) ($validated['grade'] ?? ''));
        $status = (string) ($validated['status'] ?? '');
        $page = (int) ($validated['page'] ?? 1);
        $limit = (int) ($validated['limit'] ?? 8);

        $query = Student::query();

        if ($user->role === 'student') {
            if (! $user->student_id) {
                return response()->json([
                    'data' => [],
                    'total' => 0,
                    'page' => $page,
                    'limit' => $limit,
                    'totalPages' => 0,
                ]);
            }
            $query->where('id', $user->student_id);
        } elseif ($user->role === 'teacher') {
            $teacherCourses = Course::query()
                ->where(function ($q) use ($user) {
                    $q->where('instructor_email', $user->email)
                      ->orWhere('instructor', $user->name);
                })
                ->pluck('id');

            $studentIds = $teacherCourses->isEmpty()
                ? collect()
                : Enrollment::query()
                    ->whereIn('course_id', $teacherCourses)
                    ->where('status', 'enrolled')
                    ->pluck('student_id')
                    ->unique()
                    ->values();

            if ($studentIds->isEmpty()) {
                return response()->json([
                    'data' => [],
                    'total' => 0,
                    'page' => $page,
                    'limit' => $limit,
                    'totalPages' => 0,
                ]);
            }

            $query->whereIn('id', $studentIds);
        }

        if ($search !== '') {
            $like = '%'.$search.'%';
            $query->where(function ($q) use ($like) {
                $q->where('first_name', 'ilike', $like)
                  ->orWhere('last_name', 'ilike', $like)
                  ->orWhere('email', 'ilike', $like)
                  ->orWhere('student_id', 'ilike', $like);
            });
        }

        if ($grade !== '') {
            $query->where('grade', $grade);
        }

        if ($status !== '') {
            $query->where('status', $status);
        }

        $total = (clone $query)->count();
        $rows = $query->orderByDesc('id')->offset(($page - 1) * $limit)->limit($limit)->get();

        $data = $rows->map(function ($student) use ($user) {
            return $user->role === 'teacher'
                ? $this->dashboardService->serializeStudentRedacted($student)
                : $this->dashboardService->serializeStudent($student);
        })->values()->all();

        return response()->json([
            'data' => $data,
            'total' => $total,
            'page' => $page,
            'limit' => $limit,
            'totalPages' => max(1, (int) ceil($total / $limit)),
        ]);
    }

    public function store(Request $request)
    {
        // Authorization is handled by the route middleware:
        // role:admin,teacher + permission:can_add_student.
        $validated = $request->validate([
            'firstName' => ['required', 'string', 'max:80'],
            'lastName' => ['required', 'string', 'max:80'],
            'email' => ['required', 'string', 'email', 'max:160'],
            'phone' => ['nullable', 'string', 'max:32'],
            'gender' => ['nullable', 'string', 'max:20'],
            'dateOfBirth' => ['nullable', 'string', 'regex:/^\d{4}-\d{2}-\d{2}$/'],
            'grade' => ['required', 'string', 'max:40'],
            'section' => ['nullable', 'string', 'max:20'],
            'status' => ['nullable', 'string', Rule::in(['active', 'inactive', 'graduated', 'transferred'])],
            'address' => ['nullable', 'string', 'max:4000'],
            'guardianName' => ['nullable', 'string', 'max:120'],
            'guardianPhone' => ['nullable', 'string', 'max:32'],
            'enrollmentDate' => ['nullable', 'string', 'regex:/^\d{4}-\d{2}-\d{2}$/'],
            'totalFees' => ['nullable', 'integer', 'min:0', 'max:2000000000'],
            'paidFees' => ['nullable', 'integer', 'min:0', 'max:2000000000'],
            'notes' => ['nullable', 'string', 'max:10000'],
        ]);

        $firstName = trim($validated['firstName']);
        $lastName = trim($validated['lastName']);
        $email = mb_strtolower(trim($validated['email']));
        $grade = trim($validated['grade']);
        $totalFees = (int) ($validated['totalFees'] ?? 1800);
        $paidFees = (int) ($validated['paidFees'] ?? 0);

        if ($paidFees > $totalFees) {
            return response()->json([
                'error' => 'Invalid request data.',
                'details' => [['path' => 'paidFees', 'message' => 'Paid fees cannot exceed total fees.']],
            ], 422);
        }

        $year = now()->year;
        $studentId = 'STU-'.$year.'-'.strtoupper(Str::random(14));
        $today = now()->toDateString();
        $avatarColors = ['violet', 'blue', 'green', 'amber', 'rose', 'cyan'];

        try {
            $student = Student::create([
                'student_id' => $studentId,
                'first_name' => $firstName,
                'last_name' => $lastName,
                'email' => $email,
                'phone' => (string) ($validated['phone'] ?? '+1 (555) 000-0000'),
                'gender' => (string) ($validated['gender'] ?? 'Female'),
                'date_of_birth' => (string) ($validated['dateOfBirth'] ?? '2009-01-01'),
                'grade' => $grade,
                'section' => (string) ($validated['section'] ?? 'A'),
                'status' => (string) ($validated['status'] ?? 'active'),
                'address' => (string) ($validated['address'] ?? 'Address not provided'),
                'guardian_name' => trim((string) ($validated['guardianName'] ?? '')) !== '' ? (string) $validated['guardianName'] : "{$firstName}'s guardian",
                'guardian_phone' => (string) ($validated['guardianPhone'] ?? '+1 (555) 000-0000'),
                'enrollment_date' => (string) ($validated['enrollmentDate'] ?? $today),
                'total_fees' => $totalFees,
                'paid_fees' => $paidFees,
                'avatar_color' => $avatarColors[array_rand($avatarColors)],
                'notes' => (string) ($validated['notes'] ?? ''),
            ]);
        } catch (QueryException $e) {
            $message = $e->getMessage();
            $unique = str_contains($message, 'duplicate') || str_contains($message, 'unique') || str_contains($message, 'Unique');
            if ($unique) {
                return response()->json(['error' => 'A student with this email or ID already exists.'], 409);
            }
            return response()->json(['error' => 'Unable to create student.'], 500);
        }

        $this->activityLogger->log(
            'student',
            'New student enrolled',
            "{$firstName} {$lastName} was enrolled in {$grade}, Section {$student->section}."
        );

        return response()->json($this->dashboardService->serializeStudent($student), 201);
    }

    public function show(Request $request, string $id)
    {
        $studentId = $this->parseId($id);
        if (! $studentId) {
            return response()->json(['error' => 'Student not found.'], 404);
        }

        $user = $request->user();

        if ($user->role !== 'admin') {
            $assignedCourseIds = [];
            if ($user->role === 'teacher') {
                $assignedCourseIds = Course::query()
                    ->where(function ($q) use ($user) {
                        $q->where('instructor_email', $user->email)->orWhere('instructor', $user->name);
                    })
                    ->pluck('id')
                    ->all();
            }

            $studentCourseIds = Enrollment::query()
                ->where('student_id', $studentId)
                ->where('status', 'enrolled')
                ->pluck('course_id')
                ->all();

            $allowed = $this->canAccessStudent($user, $studentId, $assignedCourseIds, $studentCourseIds);
            if (! $allowed) {
                $message = $user->role === 'student'
                    ? 'You can only view your own student record.'
                    : 'You can only view students enrolled in your courses.';
                return response()->json(['error' => $message], 403);
            }
        }

        $student = Student::find($studentId);
        if (! $student) {
            return response()->json(['error' => 'Student not found.'], 404);
        }

        $payload = $user->role === 'teacher'
            ? $this->dashboardService->serializeStudentRedacted($student)
            : $this->dashboardService->serializeStudent($student);

        return response()->json($payload);
    }

    public function update(Request $request, string $id)
    {
        $studentId = $this->parseId($id);
        if (! $studentId) {
            return response()->json(['error' => 'Student not found.'], 404);
        }

        $scopeError = $this->authorizeStudentWrite($request->user(), $studentId);
        if ($scopeError) {
            return $scopeError;
        }

        $validated = $request->validate([
            'firstName' => ['sometimes', 'string', 'max:80'],
            'lastName' => ['sometimes', 'string', 'max:80'],
            'email' => ['sometimes', 'string', 'email', 'max:160'],
            'phone' => ['sometimes', 'string', 'max:32'],
            'gender' => ['sometimes', 'string', 'max:20'],
            'dateOfBirth' => ['sometimes', 'string', 'regex:/^\d{4}-\d{2}-\d{2}$/'],
            'grade' => ['sometimes', 'string', 'max:40'],
            'section' => ['sometimes', 'string', 'max:20'],
            'status' => ['sometimes', 'string', Rule::in(['active', 'inactive', 'graduated', 'transferred'])],
            'address' => ['sometimes', 'string', 'max:4000'],
            'guardianName' => ['sometimes', 'string', 'max:120'],
            'guardianPhone' => ['sometimes', 'string', 'max:32'],
            'enrollmentDate' => ['sometimes', 'string', 'regex:/^\d{4}-\d{2}-\d{2}$/'],
            'totalFees' => ['sometimes', 'integer', 'min:0', 'max:2000000000'],
            'notes' => ['sometimes', 'string', 'max:10000'],
        ]);

        if (empty($validated)) {
            return response()->json(['error' => 'Provide at least one student field to update.'], 422);
        }

        $map = [
            'firstName' => 'first_name',
            'lastName' => 'last_name',
            'email' => 'email',
            'phone' => 'phone',
            'gender' => 'gender',
            'dateOfBirth' => 'date_of_birth',
            'grade' => 'grade',
            'section' => 'section',
            'status' => 'status',
            'address' => 'address',
            'guardianName' => 'guardian_name',
            'guardianPhone' => 'guardian_phone',
            'enrollmentDate' => 'enrollment_date',
            'totalFees' => 'total_fees',
            'notes' => 'notes',
        ];

        $updates = [];
        foreach ($map as $input => $column) {
            if (array_key_exists($input, $validated)) {
                $updates[$column] = $input === 'email'
                    ? mb_strtolower(trim((string) $validated[$input]))
                    : $validated[$input];
            }
        }

        try {
            $student = DB::transaction(function () use ($studentId, $updates) {
                $current = Student::where('id', $studentId)->lockForUpdate()->first();
                if (! $current) {
                    return null;
                }
                $newTotal = array_key_exists('total_fees', $updates) ? (int) $updates['total_fees'] : (int) $current->total_fees;
                if ((int) $current->paid_fees > $newTotal) {
                    throw new \RuntimeException('Total fees cannot be lower than recorded payments.');
                }
                $current->fill($updates);
                $current->save();
                return $current;
            });
        } catch (\RuntimeException $e) {
            return response()->json(['error' => $e->getMessage()], 400);
        } catch (QueryException $e) {
            $message = $e->getMessage();
            $unique = str_contains($message, 'duplicate') || str_contains($message, 'unique') || str_contains($message, 'Unique');
            if ($unique) {
                return response()->json(['error' => 'This email is already in use.'], 409);
            }
            return response()->json(['error' => 'Unable to update student.'], 500);
        }

        if (! $student) {
            return response()->json(['error' => 'Student not found.'], 404);
        }

        $this->activityLogger->log('student', 'Student record updated', "{$student->first_name} {$student->last_name}'s profile was updated.");

        return response()->json($this->dashboardService->serializeStudent($student));
    }

    public function destroy(Request $request, string $id)
    {
        $studentId = $this->parseId($id);
        if (! $studentId) {
            return response()->json(['error' => 'Student not found.'], 404);
        }

        $scopeError = $this->authorizeStudentWrite($request->user(), $studentId);
        if ($scopeError) {
            return $scopeError;
        }

        $student = Student::find($studentId);
        if (! $student) {
            return response()->json(['error' => 'Student not found.'], 404);
        }

        $name = $student->first_name.' '.$student->last_name;
        $student->delete();

        $this->activityLogger->log('student', 'Student removed', "{$name} was removed from the system.");

        return response()->json(['success' => true]);
    }

    /**
     * PATCH /api/students/{id}/inline-update
     *
     * Saves a single editable table cell (name, class, phone, status, ...)
     * without a page reload. Used by the inline editing UI on the Students list.
     */
    public function inlineUpdate(Request $request, string $id)
    {
        $studentId = $this->parseId($id);
        if (! $studentId) {
            return response()->json(['error' => 'Student not found.'], 404);
        }

        $scopeError = $this->authorizeStudentWrite($request->user(), $studentId);
        if ($scopeError) {
            return $scopeError;
        }

        $validated = $request->validate([
            'field' => ['required', 'string', Rule::in([
                'name', 'firstName', 'lastName', 'email', 'phone', 'grade', 'section', 'status',
                'guardianName', 'guardianPhone',
            ])],
            'value' => ['required', 'string', 'max:160'],
        ]);

        $field = (string) $validated['field'];
        $raw = trim((string) $validated['value']);

        if ($raw === '') {
            return response()->json([
                'error' => 'Invalid request data.',
                'details' => [['path' => 'value', 'message' => 'This value cannot be empty.']],
            ], 422);
        }

        $updates = [];

        switch ($field) {
            case 'name':
                $parts = preg_split('/\s+/', $raw, -1, PREG_SPLIT_NO_EMPTY) ?: [];
                if (count($parts) < 2) {
                    return response()->json([
                        'error' => 'Invalid request data.',
                        'details' => [['path' => 'value', 'message' => 'Enter both a first and last name.']],
                    ], 422);
                }
                $firstName = (string) array_shift($parts);
                $lastName = implode(' ', $parts);
                if (mb_strlen($firstName) > 80 || mb_strlen($lastName) > 80) {
                    return response()->json([
                        'error' => 'Invalid request data.',
                        'details' => [['path' => 'value', 'message' => 'Names must be 80 characters or fewer.']],
                    ], 422);
                }
                $updates = ['first_name' => $firstName, 'last_name' => $lastName];
                break;

            case 'firstName':
            case 'lastName':
            case 'guardianName':
                if (mb_strlen($raw) > 80) {
                    return response()->json([
                        'error' => 'Invalid request data.',
                        'details' => [['path' => 'value', 'message' => 'This value must be 80 characters or fewer.']],
                    ], 422);
                }
                $column = match ($field) {
                    'firstName' => 'first_name',
                    'lastName' => 'last_name',
                    default => 'guardian_name',
                };
                $updates = [$column => $raw];
                break;

            case 'email':
                $email = mb_strtolower($raw);
                if (! filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 160) {
                    return response()->json([
                        'error' => 'Invalid request data.',
                        'details' => [['path' => 'value', 'message' => 'Enter a valid email address.']],
                    ], 422);
                }
                $updates = ['email' => $email];
                break;

            case 'status':
                $status = strtolower($raw);
                if (! in_array($status, ['active', 'inactive', 'graduated', 'transferred'], true)) {
                    return response()->json([
                        'error' => 'Invalid request data.',
                        'details' => [['path' => 'value', 'message' => 'Choose a valid student status.']],
                    ], 422);
                }
                $updates = ['status' => $status];
                break;

            case 'phone':
            case 'guardianPhone':
                if (mb_strlen($raw) > 32) {
                    return response()->json([
                        'error' => 'Invalid request data.',
                        'details' => [['path' => 'value', 'message' => 'Phone numbers must be 32 characters or fewer.']],
                    ], 422);
                }
                $updates = [($field === 'phone' ? 'phone' : 'guardian_phone') => $raw];
                break;

            case 'section':
                if (mb_strlen($raw) > 20) {
                    return response()->json([
                        'error' => 'Invalid request data.',
                        'details' => [['path' => 'value', 'message' => 'Sections must be 20 characters or fewer.']],
                    ], 422);
                }
                $updates = ['section' => $raw];
                break;

            default: // grade
                if (mb_strlen($raw) > 40) {
                    return response()->json([
                        'error' => 'Invalid request data.',
                        'details' => [['path' => 'value', 'message' => 'Grades must be 40 characters or fewer.']],
                    ], 422);
                }
                $updates = ['grade' => $raw];
                break;
        }

        try {
            $student = DB::transaction(function () use ($studentId, $updates) {
                $current = Student::where('id', $studentId)->lockForUpdate()->first();
                if (! $current) {
                    return null;
                }
                $current->fill($updates);
                $current->save();

                return $current;
            });
        } catch (QueryException $e) {
            $message = $e->getMessage();
            $unique = str_contains($message, 'duplicate') || str_contains($message, 'unique') || str_contains($message, 'Unique');
            if ($unique) {
                return response()->json([
                    'error' => 'Invalid request data.',
                    'details' => [['path' => 'value', 'message' => 'This email is already in use.']],
                ], 422);
            }

            return response()->json(['error' => 'Unable to save this change.'], 500);
        }

        if (! $student) {
            return response()->json(['error' => 'Student not found.'], 404);
        }

        $this->activityLogger->log(
            'student',
            'Student record updated',
            "{$student->first_name} {$student->last_name}'s {$this->inlineFieldLabel($field)} was updated inline.",
        );

        return response()->json($this->dashboardService->serializeStudent($student));
    }

    /**
     * Admins may edit any student; teachers only students enrolled in their courses.
     */
    private function authorizeStudentWrite($user, int $studentId): ?\Illuminate\Http\JsonResponse
    {
        if ($user->role === 'admin') {
            return null;
        }

        if ($user->role === 'teacher') {
            $assignedCourseIds = Course::query()
                ->where(function ($q) use ($user) {
                    $q->where('instructor_email', $user->email)->orWhere('instructor', $user->name);
                })
                ->pluck('id');

            $enrolled = $assignedCourseIds->isNotEmpty() && Enrollment::query()
                ->where('student_id', $studentId)
                ->whereIn('course_id', $assignedCourseIds)
                ->where('status', 'enrolled')
                ->exists();

            if ($enrolled) {
                return null;
            }

            return response()->json(['error' => 'You can only update students enrolled in your courses.'], 403);
        }

        return response()->json(['error' => 'Your role does not have access to this resource.'], 403);
    }

    private function inlineFieldLabel(string $field): string
    {
        return match ($field) {
            'name' => 'name',
            'firstName' => 'first name',
            'lastName' => 'last name',
            'guardianName' => 'guardian name',
            'guardianPhone' => 'guardian phone',
            default => $field,
        };
    }

    private function parseId(string $id): ?int
    {
        if (! preg_match('/^[1-9]\d{0,9}$/', $id)) {
            return null;
        }
        $value = (int) $id;
        return $value > 0 ? $value : null;
    }

    private function canAccessStudent($user, int $studentId, array $assignedCourseIds, array $studentCourseIds): bool
    {
        if ($user->role === 'admin') return true;
        if ($user->role === 'student') return (int) $user->student_id === $studentId;
        foreach ($assignedCourseIds as $courseId) {
            if (in_array((int) $courseId, array_map('intval', $studentCourseIds), true)) {
                return true;
            }
        }
        return false;
    }
}
