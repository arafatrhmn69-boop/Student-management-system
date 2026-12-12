<?php

namespace App\Services;

use App\Models\Activity;
use App\Models\Attendance;
use App\Models\Course;
use App\Models\Event;
use App\Models\Payment;
use App\Models\Student;
use Carbon\Carbon;

class DashboardService
{
    public function getDashboardData(): array
    {
        $studentRows = Student::orderByDesc('id')->get();
        $courseRows = Course::orderBy('id')->get();
        $attendanceRows = Attendance::all();
        $paymentRows = Payment::all();
        $eventRows = Event::orderBy('event_date')->get();
        $activityRows = Activity::orderByDesc('created_at')->limit(5)->get();

        $activeStudents = $studentRows->where('status', 'active')->count();
        $totalFees = (int) $studentRows->sum('total_fees');
        $collectedFees = (int) $studentRows->sum('paid_fees');
        $present = $attendanceRows->where('status', 'present')->count();
        $late = $attendanceRows->where('status', 'late')->count();
        $absent = $attendanceRows->where('status', 'absent')->count();
        $attendanceTotal = max($attendanceRows->count(), 1);
        $attendanceRate = round((($present + $late) / $attendanceTotal) * 1000) / 10;

        $now = Carbon::now();
        $trend = [];
        for ($offset = 5; $offset >= 0; $offset--) {
            $date = $now->copy()->startOfMonth()->subMonths($offset);
            $year = (int) $date->format('Y');
            $month = (int) $date->format('n');

            $monthlyStudents = $studentRows->filter(function ($student) use ($year, $month) {
                $enrolled = Carbon::parse($student->enrollment_date);
                return (int) $enrolled->format('Y') === $year && (int) $enrolled->format('n') === $month;
            })->count();

            $monthlyAttendance = $attendanceRows->filter(function ($row) use ($year, $month) {
                $attended = Carbon::parse($row->attendance_date);
                return (int) $attended->format('Y') === $year && (int) $attended->format('n') === $month;
            });
            $attendedCount = $monthlyAttendance->where('status', '!=', 'absent')->count();

            $trend[] = [
                'label' => $date->format('M'),
                'students' => $monthlyStudents,
                'attendance' => $monthlyAttendance->count() > 0
                    ? (int) round(($attendedCount / $monthlyAttendance->count()) * 100)
                    : 0,
            ];
        }

        $gradeLabels = ['Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'];
        $gradeColors = ['#7c5cfc', '#4f8cff', '#2fc6a2', '#ffb84d'];
        $gradeDistribution = [];
        foreach ($gradeLabels as $index => $grade) {
            $gradeDistribution[] = [
                'label' => $grade,
                'value' => $studentRows->where('grade', $grade)->count(),
                'color' => $gradeColors[$index],
            ];
        }

        $attendanceTrend = [];
        for ($i = 0; $i < 7; $i++) {
            $date = Carbon::now()->subDays(6 - $i);
            $key = $date->toDateString();
            $dayRows = $attendanceRows->where('attendance_date', $key);
            $value = $dayRows->count() > 0
                ? (int) round(($dayRows->where('status', '!=', 'absent')->count() / $dayRows->count()) * 100)
                : 0;
            $attendanceTrend[] = [
                'label' => $date->format('D'),
                'value' => $value,
            ];
        }

        $today = Carbon::now()->toDateString();
        $upcomingEvents = $eventRows
            ->filter(fn ($event) => $event->event_date >= $today)
            ->take(4)
            ->values()
            ->map(fn ($event) => $this->serializeEvent($event))
            ->all();

        return [
            'stats' => [
                'totalStudents' => $studentRows->count(),
                'activeStudents' => $activeStudents,
                'totalCourses' => $courseRows->where('status', 'active')->count(),
                'attendanceRate' => $attendanceRate,
                'feeCollectionRate' => $totalFees > 0 ? round(($collectedFees / $totalFees) * 1000) / 10 : 0.0,
                'totalFees' => $totalFees,
                'collectedFees' => $collectedFees,
                'pendingFees' => $totalFees - $collectedFees,
                'newEnrollments' => $trend[count($trend) - 1]['students'] ?? 0,
            ],
            'recentStudents' => $studentRows->take(5)->values()->map(fn ($s) => $this->serializeStudent($s))->all(),
            'upcomingEvents' => $upcomingEvents,
            'recentActivities' => $activityRows->map(fn ($a) => $this->serializeActivity($a))->all(),
            'enrollmentTrend' => $trend,
            'gradeDistribution' => $gradeDistribution,
            'attendanceBreakdown' => [
                'present' => $present,
                'late' => $late,
                'absent' => $absent,
            ],
            'attendanceTrend' => $attendanceTrend,
        ];
    }

    public function serializeStudent(Student $student): array
    {
        return [
            'id' => $student->id,
            'studentId' => $student->student_id,
            'firstName' => $student->first_name,
            'lastName' => $student->last_name,
            'email' => $student->email,
            'phone' => $student->phone,
            'gender' => $student->gender,
            'dateOfBirth' => $student->date_of_birth,
            'grade' => $student->grade,
            'section' => $student->section,
            'status' => $student->status,
            'address' => $student->address,
            'guardianName' => $student->guardian_name,
            'guardianPhone' => $student->guardian_phone,
            'enrollmentDate' => $student->enrollment_date,
            'totalFees' => (int) $student->total_fees,
            'paidFees' => (int) $student->paid_fees,
            'avatarColor' => $student->avatar_color,
            'notes' => $student->notes ?? '',
            'createdAt' => $student->created_at?->toISOString(),
        ];
    }

    public function serializeStudentRedacted(Student $student): array
    {
        return [
            'id' => $student->id,
            'studentId' => $student->student_id,
            'firstName' => $student->first_name,
            'lastName' => $student->last_name,
            'email' => $student->email,
            'gender' => $student->gender,
            'dateOfBirth' => $student->date_of_birth,
            'grade' => $student->grade,
            'section' => $student->section,
            'status' => $student->status,
            'enrollmentDate' => $student->enrollment_date,
            'avatarColor' => $student->avatar_color,
            'createdAt' => $student->created_at?->toISOString(),
        ];
    }

    public function serializeCourse(Course $course, ?int $enrolledCount = null): array
    {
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
            'enrolled' => $enrolledCount ?? (int) $course->enrolled,
            'status' => $course->status,
            'description' => $course->description ?? '',
            'createdAt' => $course->created_at?->toISOString(),
        ];
    }

    public function serializeEvent(Event $event): array
    {
        return [
            'id' => $event->id,
            'title' => $event->title,
            'description' => $event->description ?? '',
            'eventDate' => $event->event_date,
            'startTime' => $event->start_time,
            'endTime' => $event->end_time,
            'location' => $event->location,
            'category' => $event->category,
            'color' => $event->color,
            'createdAt' => $event->created_at?->toISOString(),
        ];
    }

    public function serializeActivity(Activity $activity): array
    {
        return [
            'id' => $activity->id,
            'type' => $activity->type,
            'title' => $activity->title,
            'description' => $activity->description,
            'createdAt' => $activity->created_at?->toISOString(),
        ];
    }
}
