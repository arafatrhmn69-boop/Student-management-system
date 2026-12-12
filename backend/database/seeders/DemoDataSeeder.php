<?php

namespace Database\Seeders;

use App\Models\Activity;
use App\Models\Attendance;
use App\Models\AuthUser;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Event;
use App\Models\Grade;
use App\Models\Payment;
use App\Models\SchoolSetting;
use App\Models\Student;
use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DemoDataSeeder extends Seeder
{
    public function run(): void
    {
        $this->runSeed();
        $this->ensureAuthAccounts();
    }

    private function runSeed(): void
    {
        $existingStudents = Student::count();
        $existingCourses = Course::count();
        // Only seed an empty database; a partly populated one is left untouched.
        if ($existingStudents > 0 || $existingCourses > 0) {
            // Still make sure the settings row exists.
            $this->ensureSettings();
            return;
        }

        $this->ensureSettings();

        $avatarColors = ['violet', 'blue', 'green', 'amber', 'rose', 'cyan'];

        $studentProfiles = [
            ['Olivia', 'Rhye', 'olivia.rhye@northstar.edu', 'Grade 10', 'A'],
            ['Phoenix', 'Baker', 'phoenix.baker@northstar.edu', 'Grade 11', 'B'],
            ['Lana', 'Steiner', 'lana.steiner@northstar.edu', 'Grade 9', 'A'],
            ['Demi', 'Wilkinson', 'demi.wilkinson@northstar.edu', 'Grade 12', 'C'],
            ['Drew', 'Cano', 'drew.cano@northstar.edu', 'Grade 10', 'B'],
            ['Natali', 'Craig', 'natali.craig@northstar.edu', 'Grade 11', 'A'],
            ['Orlando', 'Diggs', 'orlando.diggs@northstar.edu', 'Grade 9', 'C'],
            ['Andi', 'Lane', 'andi.lane@northstar.edu', 'Grade 12', 'A'],
            ['Kate', 'Morrison', 'kate.morrison@northstar.edu', 'Grade 10', 'B'],
            ['Koray', 'Okumus', 'koray.okumus@northstar.edu', 'Grade 11', 'C'],
            ['Mia', 'Chen', 'mia.chen@northstar.edu', 'Grade 9', 'A'],
            ['Noah', 'Williams', 'noah.williams@northstar.edu', 'Grade 12', 'B'],
            ['Ava', 'Thompson', 'ava.thompson@northstar.edu', 'Grade 10', 'A'],
            ['Liam', 'Anderson', 'liam.anderson@northstar.edu', 'Grade 11', 'B'],
            ['Sophia', 'Martinez', 'sophia.martinez@northstar.edu', 'Grade 9', 'C'],
            ['Ethan', 'Taylor', 'ethan.taylor@northstar.edu', 'Grade 12', 'A'],
            ['Isabella', 'Moore', 'isabella.moore@northstar.edu', 'Grade 10', 'B'],
            ['Mason', 'Jackson', 'mason.jackson@northstar.edu', 'Grade 11', 'A'],
            ['Amelia', 'Martin', 'amelia.martin@northstar.edu', 'Grade 9', 'B'],
            ['Lucas', 'Lee', 'lucas.lee@northstar.edu', 'Grade 12', 'C'],
            ['Harper', 'Perez', 'harper.perez@northstar.edu', 'Grade 10', 'A'],
            ['Elijah', 'Thompson', 'elijah.thompson@northstar.edu', 'Grade 11', 'B'],
            ['Evelyn', 'White', 'evelyn.white@northstar.edu', 'Grade 9', 'A'],
            ['James', 'Harris', 'james.harris@northstar.edu', 'Grade 12', 'B'],
            ['Aria', 'Clark', 'aria.clark@northstar.edu', 'Grade 10', 'C'],
            ['Benjamin', 'Lewis', 'benjamin.lewis@northstar.edu', 'Grade 11', 'A'],
            ['Ella', 'Robinson', 'ella.robinson@northstar.edu', 'Grade 9', 'B'],
            ['Henry', 'Walker', 'henry.walker@northstar.edu', 'Grade 12', 'A'],
            ['Scarlett', 'Young', 'scarlett.young@northstar.edu', 'Grade 10', 'B'],
            ['Alexander', 'Allen', 'alexander.allen@northstar.edu', 'Grade 11', 'C'],
            ['Grace', 'King', 'grace.king@northstar.edu', 'Grade 9', 'A'],
            ['Daniel', 'Wright', 'daniel.wright@northstar.edu', 'Grade 12', 'B'],
        ];

        $courseProfiles = [
            ['Mathematics', 'MATH-101', 'Dr. Sarah Mitchell', 'violet', 'Mon, Wed · 09:00', 'Room 204', 42, 36],
            ['English Literature', 'ENG-201', 'Prof. James Wilson', 'blue', 'Tue, Thu · 10:30', 'Room 108', 38, 31],
            ['Physics', 'PHY-301', 'Dr. Emily Carter', 'cyan', 'Mon, Wed · 11:00', 'Science Lab 2', 32, 28],
            ['Computer Science', 'CS-210', 'Michael Roberts', 'green', 'Tue, Thu · 13:00', 'Tech Lab 1', 36, 34],
            ['History', 'HIST-110', 'Dr. Amanda Brooks', 'amber', 'Fri · 09:30', 'Room 302', 40, 27],
            ['Biology', 'BIO-150', 'Dr. Kevin Patel', 'rose', 'Mon, Thu · 14:00', 'Science Lab 1', 34, 29],
            ['Art & Design', 'ART-100', 'Sofia Rodriguez', 'violet', 'Wed · 14:30', 'Art Studio', 24, 19],
            ['Physical Education', 'PE-100', 'Coach Marcus Lee', 'green', 'Tue, Fri · 08:00', 'Sports Complex', 48, 41],
        ];

        $insertedCourses = collect();
        foreach ($courseProfiles as $p) {
            [$name, $code, $instructor, $color, $schedule, $room, $capacity, $enrolled] = $p;
            $insertedCourses->push(Course::create([
                'name' => $name,
                'code' => $code,
                'instructor' => $instructor,
                'instructor_email' => rtrim(preg_replace('/[^a-z]+/', '.', mb_strtolower($instructor)), '.').'@northstar.edu',
                'color' => $color,
                'credits' => (str_starts_with($code, 'PE') || str_starts_with($code, 'ART')) ? 2 : 3,
                'schedule' => $schedule,
                'room' => $room,
                'capacity' => $capacity,
                'enrolled' => $enrolled,
                'status' => 'active',
                'description' => "A comprehensive ".mb_strtolower($name)." program focused on practical learning, critical thinking, and academic excellence.",
            ]));
        }

        $insertedStudents = collect();
        foreach ($studentProfiles as $index => $p) {
            [$firstName, $lastName, $email, $grade, $section] = $p;
            $totalFees = $grade === 'Grade 12' ? 2400 : 1800;
            $feePattern = $index % 7;
            $paidFees = $feePattern === 0 ? (int) round($totalFees * 0.45) : ($feePattern < 3 ? $totalFees : (int) round($totalFees * 0.75));

            $insertedStudents->push(Student::create([
                'student_id' => 'STU-2026-'.str_pad((string) ($index + 1), 3, '0', STR_PAD_LEFT),
                'first_name' => $firstName,
                'last_name' => $lastName,
                'email' => $email,
                'phone' => '+1 (555) '.str_pad((string) (210 + $index), 3, '0', STR_PAD_LEFT).'-'.str_pad((string) (8400 + $index * 17), 4, '0', STR_PAD_LEFT),
                'gender' => $index % 2 === 0 ? 'Female' : 'Male',
                'date_of_birth' => (2008 + ($index % 5)).'-'.str_pad((string) (($index % 12) + 1), 2, '0', STR_PAD_LEFT).'-'.str_pad((string) (($index % 24) + 1), 2, '0', STR_PAD_LEFT),
                'grade' => $grade,
                'section' => $section,
                'status' => ($index === 29 || $index === 31) ? 'inactive' : 'active',
                'address' => (120 + $index * 7).' Maple Avenue, Springfield',
                'guardian_name' => ($index % 2 === 0 ? 'Robert' : 'Susan').' '.$lastName,
                'guardian_phone' => '+1 (555) '.str_pad((string) (310 + $index), 3, '0', STR_PAD_LEFT).'-'.str_pad((string) (9200 + $index * 13), 4, '0', STR_PAD_LEFT),
                'enrollment_date' => $this->daysFromNow(-($index * 6 + 4)),
                'total_fees' => $totalFees,
                'paid_fees' => $paidFees,
                'avatar_color' => $avatarColors[$index % count($avatarColors)],
                'notes' => $index % 4 === 0 ? 'Honor roll student and active club member.' : '',
            ]));
        }

        // Attendance
        $attendanceRows = [];
        for ($dayOffset = 1; $dayOffset <= 24; $dayOffset++) {
            $date = Carbon::now()->subDays($dayOffset);
            if ($date->isWeekend()) continue;
            foreach ($insertedStudents as $studentIndex => $student) {
                $course = $insertedCourses[($studentIndex + $dayOffset) % $insertedCourses->count()];
                $marker = ($studentIndex * 3 + $dayOffset) % 17;
                $status = $marker === 0 ? 'absent' : ($marker < 4 ? 'late' : ($marker === 4 ? 'excused' : 'present'));
                $attendanceRows[] = [
                    'student_id' => $student->id,
                    'course_id' => $course->id,
                    'attendance_date' => $date->toDateString(),
                    'status' => $status,
                    'note' => $status === 'late' ? 'Arrived 10 minutes after class started.' : '',
                    'created_at' => now(),
                ];
            }
        }
        foreach (array_chunk($attendanceRows, 500) as $chunk) {
            Attendance::insert($chunk);
        }

        // Payments
        $paymentRows = [];
        foreach ($insertedStudents as $index => $student) {
            if ((int) $student->paid_fees > 0) {
                $methods = ['Credit Card', 'Bank Transfer', 'Cash', 'Online'];
                $paymentRows[] = [
                    'student_id' => $student->id,
                    'amount' => (int) $student->paid_fees,
                    'method' => $methods[$index % 4],
                    'status' => (int) $student->paid_fees === (int) $student->total_fees ? 'paid' : 'partial',
                    'reference' => 'PAY-'.(26000 + $index),
                    'paid_at' => $this->daysFromNow(-($index % 18)),
                    'description' => "Tuition fee payment for {$student->grade}",
                    'created_at' => now(),
                ];
            }
        }
        if (! empty($paymentRows)) {
            Payment::insert($paymentRows);
        }

        // Events
        Event::insert([
            [
                'title' => 'Parent–teacher conference',
                'description' => 'Meet faculty and discuss student progress for the current term.',
                'event_date' => $this->daysFromNow(2),
                'start_time' => '09:00',
                'end_time' => '15:00',
                'location' => 'Main Auditorium',
                'category' => 'Meeting',
                'color' => 'violet',
                'created_at' => now(),
            ],
            [
                'title' => 'Science & innovation fair',
                'description' => 'Student projects, live experiments, and awards ceremony.',
                'event_date' => $this->daysFromNow(5),
                'start_time' => '10:00',
                'end_time' => '16:00',
                'location' => 'Science Wing',
                'category' => 'Academic',
                'color' => 'cyan',
                'created_at' => now(),
            ],
            [
                'title' => 'Inter-school basketball',
                'description' => 'Northstar Lions take on Riverside High in the regional semifinal.',
                'event_date' => $this->daysFromNow(8),
                'start_time' => '15:30',
                'end_time' => '18:00',
                'location' => 'Sports Complex',
                'category' => 'Sports',
                'color' => 'amber',
                'created_at' => now(),
            ],
            [
                'title' => 'Spring arts showcase',
                'description' => 'An evening of music, visual art, and student performances.',
                'event_date' => $this->daysFromNow(12),
                'start_time' => '17:00',
                'end_time' => '20:00',
                'location' => 'Arts Center',
                'category' => 'Cultural',
                'color' => 'rose',
                'created_at' => now(),
            ],
        ]);

        // Enrollments
        $enrollmentRows = [];
        foreach ($insertedStudents as $studentIndex => $student) {
            $courseTotal = 4 + ($studentIndex % 3);
            for ($step = 0; $step < $courseTotal; $step++) {
                $course = $insertedCourses[($studentIndex * 2 + $step * 3) % $insertedCourses->count()];
                $key = $student->id.':'.$course->id;
                $enrollmentRows[$key] = [
                    'student_id' => $student->id,
                    'course_id' => $course->id,
                    'status' => 'enrolled',
                    'enrolled_at' => $student->enrollment_date,
                    'created_at' => now(),
                ];
            }
        }
        $enrollmentRows = array_values($enrollmentRows);
        foreach (array_chunk($enrollmentRows, 500) as $chunk) {
            Enrollment::insert($chunk);
        }

        // Grades
        $assignments = [
            ['Midterm exam', 100],
            ['Research project', 100],
            ['Class participation', 50],
        ];
        $gradeRows = [];
        foreach (array_values($enrollmentRows) as $index => $enrollment) {
            $course = $insertedCourses->firstWhere('id', $enrollment['course_id']);
            foreach ($assignments as $assignmentIndex => [$assignment, $maxScore]) {
                $spread = ($index * 7 + $assignmentIndex * 11) % 40;
                $percentage = 62 + $spread;
                $gradeRows[] = [
                    'student_id' => $enrollment['student_id'],
                    'course_id' => $enrollment['course_id'],
                    'assignment' => $assignment,
                    'max_score' => $maxScore,
                    'score' => (int) round(($percentage / 100) * $maxScore),
                    'term' => 'Term 1',
                    'feedback' => '',
                    'recorded_by' => $course?->instructor ?? '',
                    'created_at' => now(),
                    'updated_at' => now(),
                ];
            }
        }
        foreach (array_chunk($gradeRows, 500) as $chunk) {
            Grade::insert($chunk);
        }

        // Activities
        Activity::insert([
            ['type' => 'student', 'title' => 'New student enrolled', 'description' => 'Grace King was enrolled in Grade 9, Section A.', 'created_at' => now()->subMinutes(12)],
            ['type' => 'payment', 'title' => 'Fee payment received', 'description' => 'Olivia Rhye completed a $1,800 tuition payment.', 'created_at' => now()->subMinutes(48)],
            ['type' => 'course', 'title' => 'Course schedule updated', 'description' => 'Computer Science moved to Tech Lab 1.', 'created_at' => now()->subHours(2)],
            ['type' => 'attendance', 'title' => 'Attendance synchronized', 'description' => 'Today’s attendance was updated for 6 courses.', 'created_at' => now()->subHours(3)],
            ['type' => 'event', 'title' => 'New event published', 'description' => 'Parent–teacher conference added to the calendar.', 'created_at' => now()->subHours(5)],
        ]);
    }

    private function ensureAuthAccounts(): void
    {
        $accounts = AuthUser::all();
        $demoEmails = ['admin@northstar.edu', 'teacher@northstar.edu', 'student@northstar.edu'];
        $hasDemoLogins = collect($demoEmails)->every(fn ($email) => $accounts->contains(fn ($a) => $a->email === $email));
        if ($hasDemoLogins) {
            return;
        }

        $existingStudents = Student::orderBy('id')->get();
        if ($existingStudents->isEmpty()) {
            return;
        }

        $courseRows = Course::orderBy('id')->get();
        $enrollmentCount = Enrollment::count();
        $gradeCount = Grade::count();

        if ($enrollmentCount === 0 && $courseRows->isNotEmpty()) {
            $enrollmentRows = [];
            foreach ($existingStudents as $studentIndex => $student) {
                $courseTotal = 4 + ($studentIndex % 3);
                for ($step = 0; $step < $courseTotal; $step++) {
                    $course = $courseRows[($studentIndex * 2 + $step * 3) % $courseRows->count()];
                    $key = $student->id.':'.$course->id;
                    $enrollmentRows[$key] = [
                        'student_id' => $student->id,
                        'course_id' => $course->id,
                        'status' => 'enrolled',
                        'enrolled_at' => $student->enrollment_date,
                        'created_at' => now(),
                    ];
                }
            }
            $unique = array_values($enrollmentRows);
            foreach (array_chunk($unique, 500) as $chunk) {
                Enrollment::insertOrIgnore($chunk);
            }
        }

        if ($gradeCount === 0 && $courseRows->isNotEmpty()) {
            $links = Enrollment::all();
            $gradeRows = [];
            foreach ($links as $index => $link) {
                foreach ([['Midterm exam', 100], ['Research project', 100], ['Class participation', 50]] as $assignmentIndex => [$assignment, $maxScore]) {
                    $spread = ($index * 7 + $assignmentIndex * 11) % 40;
                    $percentage = 62 + $spread;
                    $course = $courseRows->firstWhere('id', $link->course_id);
                    $gradeRows[] = [
                        'student_id' => $link->student_id,
                        'course_id' => $link->course_id,
                        'assignment' => $assignment,
                        'max_score' => $maxScore,
                        'score' => (int) round(($percentage / 100) * $maxScore),
                        'term' => 'Term 1',
                        'feedback' => '',
                        'recorded_by' => $course?->instructor ?? '',
                        'created_at' => now(),
                        'updated_at' => now(),
                    ];
                }
            }
            foreach (array_chunk($gradeRows, 500) as $chunk) {
                Grade::insertOrIgnore($chunk);
            }
        }

        $adminHash = Hash::make('admin123');
        $teacherHash = Hash::make('teacher123');
        $studentHash = Hash::make('student123');
        $present = $accounts->pluck('email')->all();

        $roster = $existingStudents->take(6)->values()->map(function ($student, $index) use ($studentHash) {
            return [
                'email' => $index === 0 ? 'student@northstar.edu' : $student->email,
                'name' => $student->first_name.' '.$student->last_name,
                'password_hash' => $studentHash,
                'role' => 'student',
                'title' => $student->grade.' · Section '.$student->section,
                'avatar_color' => $student->avatar_color,
                'student_id' => $student->id,
                'status' => 'active',
                'created_at' => now(),
            ];
        })->all();

        $candidates = array_values(array_filter(array_merge([
            [
                'email' => 'admin@northstar.edu',
                'name' => 'Alex Morgan',
                'password_hash' => $adminHash,
                'role' => 'admin',
                'title' => 'School Administrator',
                'avatar_color' => 'violet',
                'student_id' => null,
                'status' => 'active',
                'created_at' => now(),
            ],
            [
                'email' => 'teacher@northstar.edu',
                'name' => 'Dr. Sarah Mitchell',
                'password_hash' => $teacherHash,
                'role' => 'teacher',
                'title' => 'Mathematics Faculty',
                'avatar_color' => 'blue',
                'student_id' => null,
                'status' => 'active',
                'created_at' => now(),
            ],
        ], $roster), fn ($account) => ! in_array($account['email'], $present, true)));

        if (! collect($candidates)->contains(fn ($a) => $a['email'] === 'student@northstar.edu') && isset($roster[0])) {
            $clash = $accounts->first(fn ($account) => $account->role === 'student');
            if ($clash && $clash->student_id) {
                $clash->email = 'student@northstar.edu';
                $clash->save();
            } else {
                $candidates[] = $roster[0];
            }
        }

        foreach ($candidates as $candidate) {
            if (AuthUser::where('email', $candidate['email'])->exists()) {
                continue;
            }
            AuthUser::create($candidate);
        }
    }

    private function ensureSettings(): void
    {
        if (! SchoolSetting::find(1)) {
            SchoolSetting::create([
                'id' => 1,
                'school_name' => 'Northstar Academy',
                'email' => 'admin@northstar.edu',
                'phone' => '+1 (555) 100-2026',
                'address' => '128 Education Lane, Springfield',
                'academic_year' => '2026–2027',
                'currency' => 'USD',
                'timezone' => 'America/New_York',
                'attendance_threshold' => 85,
                'fee_due_day' => 10,
                'email_notifications' => 1,
                'sms_notifications' => 0,
                'weekly_reports' => 1,
                'updated_at' => now(),
            ]);
        }
    }

    private function daysFromNow(int $days): string
    {
        return Carbon::now()->addDays($days)->toDateString();
    }
}
