<?php

namespace App\Services;

use App\Models\Activity;
use App\Models\Attendance;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Event;
use App\Models\Grade;
use App\Models\Payment;
use App\Models\SchoolSetting;
use App\Models\Student;
use Carbon\Carbon;

class StudentPortalService
{
    public function __construct(
        private DashboardService $dashboardService,
        private TeacherWorkspaceService $teacherWorkspaceService,
    ) {
    }

    public function getStudentPortal(int $studentId): ?array
    {
        $today = Carbon::now()->toDateString();

        $profile = Student::find($studentId);
        $courseRows = Course::orderBy('id')->get();
        $attendanceRows = Attendance::where('student_id', $studentId)->orderByDesc('attendance_date')->get();
        $paymentRows = Payment::where('student_id', $studentId)->orderByDesc('paid_at')->get();
        $gradeRows = Grade::where('student_id', $studentId)->orderByDesc('updated_at')->get();
        $enrollmentRows = Enrollment::where('student_id', $studentId)->get();
        $eventRows = Event::orderBy('event_date')->get();
        $settings = SchoolSetting::find(1);

        if (! $profile) {
            return null;
        }

        $courseById = $courseRows->keyBy('id');
        $enrolledCourseIds = $enrollmentRows->pluck('course_id')->map(fn ($id) => (int) $id)->unique()->values()->all();

        // Fall back to the subjects this student has attendance for if enrollment seeding is absent.
        foreach ($attendanceRows as $row) {
            $cid = (int) $row->course_id;
            if (! in_array($cid, $enrolledCourseIds, true)) {
                $enrolledCourseIds[] = $cid;
            }
        }

        $present = $attendanceRows->filter(fn ($row) => $this->attendanceStatusOf($row) === 'present')->count();
        $late = $attendanceRows->filter(fn ($row) => $this->attendanceStatusOf($row) === 'late')->count();
        $absent = $attendanceRows->filter(fn ($row) => $this->attendanceStatusOf($row) === 'absent')->count();
        $excused = $attendanceRows->filter(fn ($row) => $this->attendanceStatusOf($row) === 'excused')->count();

        $byCourse = array_map(function ($courseId) use ($courseById, $attendanceRows) {
            $course = $courseById->get($courseId);
            $courseAttendance = $attendanceRows->where('course_id', $courseId)->values();
            return [
                'id' => $courseId,
                'name' => $course?->name ?? 'Course',
                'code' => $course?->code ?? '—',
                'rate' => $this->teacherWorkspaceService->attendanceRateOf($courseAttendance),
                'total' => $courseAttendance->count(),
            ];
        }, $enrolledCourseIds);

        $portalCourses = [];
        foreach ($enrolledCourseIds as $courseId) {
            $course = $courseById->get($courseId);
            if (! $course) {
                continue;
            }
            $courseGrades = $gradeRows->where('course_id', $courseId)->values();
            $average = $courseGrades->count() > 0
                ? round(($courseGrades->sum(fn ($row) => $row->score / max((int) $row->max_score, 1)) / $courseGrades->count()) * 1000) / 10
                : null;

            $portalCourses[] = array_merge($this->dashboardService->serializeCourse($course), [
                'average' => $average,
                'letter' => $this->letterGrade($average),
                'gradeCount' => $courseGrades->count(),
                'attendanceRate' => $this->teacherWorkspaceService->attendanceRateOf($attendanceRows->where('course_id', $courseId)->values()),
            ]);
        }

        $balance = max(0, (int) $profile->total_fees - (int) $profile->paid_fees);
        $feeStatus = ($balance === 0 && (int) $profile->total_fees > 0)
            ? 'paid'
            : ((int) $profile->paid_fees > 0 ? 'partial' : 'pending');

        return [
            'profile' => $this->dashboardService->serializeStudent($profile),
            'attendance' => [
                'overall' => $this->teacherWorkspaceService->attendanceRateOf($attendanceRows),
                'present' => $present,
                'late' => $late,
                'absent' => $absent,
                'excused' => $excused,
                'total' => $attendanceRows->count(),
                'threshold' => $settings?->attendance_threshold ?? 85,
                'byCourse' => $byCourse,
                'recent' => $attendanceRows->take(8)->values()->map(function ($row) use ($courseById) {
                    $course = $courseById->get((int) $row->course_id);
                    return [
                        'id' => $row->id,
                        'studentId' => (int) $row->student_id,
                        'courseId' => (int) $row->course_id,
                        'attendanceDate' => $row->attendance_date,
                        'status' => $this->attendanceStatusOf($row),
                        'note' => $row->note ?? '',
                        'createdAt' => $row->created_at?->toISOString(),
                        'courseName' => $course?->name,
                        'courseCode' => $course?->code,
                    ];
                })->all(),
            ],
            'fees' => [
                'total' => (int) $profile->total_fees,
                'paid' => (int) $profile->paid_fees,
                'balance' => $balance,
                'status' => $feeStatus,
                'dueDay' => $settings?->fee_due_day ?? 10,
                'currency' => $settings?->currency ?? 'USD',
                'payments' => $paymentRows->map(fn ($row) => [
                    'id' => $row->id,
                    'studentId' => (int) $row->student_id,
                    'amount' => (int) $row->amount,
                    'method' => $row->method,
                    'status' => $row->status,
                    'reference' => $row->reference,
                    'paidAt' => $row->paid_at,
                    'description' => $row->description ?? '',
                    'createdAt' => $row->created_at?->toISOString(),
                    'studentName' => $profile->first_name.' '.$profile->last_name,
                    'studentCode' => $profile->student_id,
                ])->values()->all(),
            ],
            'courses' => $portalCourses,
            'grades' => $gradeRows->map(function ($row) use ($courseById) {
                $course = $courseById->get((int) $row->course_id);
                return [
                    'id' => $row->id,
                    'studentId' => (int) $row->student_id,
                    'courseId' => (int) $row->course_id,
                    'assignment' => $row->assignment,
                    'score' => (int) $row->score,
                    'maxScore' => (int) $row->max_score,
                    'term' => $row->term,
                    'feedback' => $row->feedback ?? '',
                    'recordedBy' => $row->recorded_by ?? '',
                    'createdAt' => $row->created_at?->toISOString(),
                    'updatedAt' => $row->updated_at?->toISOString(),
                    'courseName' => $course?->name ?? 'Course',
                    'courseCode' => $course?->code ?? '—',
                ];
            })->values()->all(),
            'events' => $eventRows
                ->filter(fn ($event) => $event->event_date >= $today)
                ->take(6)
                ->values()
                ->map(fn ($event) => $this->dashboardService->serializeEvent($event))
                ->all(),
            // Activity descriptions can include other students' details and are not scoped to this student.
            'activities' => [],
        ];
    }

    private function attendanceStatusOf($row): string
    {
        $status = $row->status;
        if (in_array($status, ['late', 'absent', 'excused'], true)) {
            return $status;
        }
        return 'present';
    }

    private function letterGrade($percentage): string
    {
        if ($percentage === null) {
            return '—';
        }
        if ($percentage >= 90) return 'A';
        if ($percentage >= 80) return 'B';
        if ($percentage >= 70) return 'C';
        if ($percentage >= 60) return 'D';
        return 'F';
    }
}
