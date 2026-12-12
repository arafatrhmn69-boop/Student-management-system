<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SchoolSetting;
use Illuminate\Http\Request;

class SettingsController extends Controller
{
    public function show()
    {
        $settings = SchoolSetting::find(1);
        if (! $settings) {
            $settings = SchoolSetting::create([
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
            ]);
        }

        return response()->json($this->serialize($settings));
    }

    public function update(Request $request)
    {
        $validated = $request->validate([
            'schoolName' => ['sometimes', 'string', 'max:160'],
            'email' => ['sometimes', 'string', 'email', 'max:160'],
            'phone' => ['sometimes', 'string', 'max:32'],
            'address' => ['sometimes', 'string', 'max:4000'],
            'academicYear' => ['sometimes', 'string', 'max:24'],
            'currency' => ['sometimes', 'string', 'regex:/^[A-Z]{3}$/'],
            'timezone' => ['sometimes', 'string', 'max:64'],
            'attendanceThreshold' => ['sometimes', 'integer', 'min:0', 'max:100'],
            'feeDueDay' => ['sometimes', 'integer', 'min:1', 'max:31'],
            'emailNotifications' => ['sometimes', 'integer', 'min:0', 'max:1'],
            'smsNotifications' => ['sometimes', 'integer', 'min:0', 'max:1'],
            'weeklyReports' => ['sometimes', 'integer', 'min:0', 'max:1'],
        ]);

        if (empty($validated)) {
            return response()->json(['error' => 'Provide at least one setting to update.'], 422);
        }

        $map = [
            'schoolName' => 'school_name',
            'email' => 'email',
            'phone' => 'phone',
            'address' => 'address',
            'academicYear' => 'academic_year',
            'currency' => 'currency',
            'timezone' => 'timezone',
            'attendanceThreshold' => 'attendance_threshold',
            'feeDueDay' => 'fee_due_day',
            'emailNotifications' => 'email_notifications',
            'smsNotifications' => 'sms_notifications',
            'weeklyReports' => 'weekly_reports',
        ];

        $updates = [];
        foreach ($map as $input => $column) {
            if (array_key_exists($input, $validated)) {
                $updates[$column] = $validated[$input];
            }
        }
        $updates['updated_at'] = now();

        $settings = SchoolSetting::find(1);
        if (! $settings) {
            $settings = SchoolSetting::create(array_merge(['id' => 1], $updates));
        } else {
            $settings->fill($updates);
            $settings->save();
        }

        return response()->json($this->serialize($settings->fresh()));
    }

    private function serialize(SchoolSetting $settings): array
    {
        return [
            'id' => $settings->id,
            'schoolName' => $settings->school_name,
            'email' => $settings->email,
            'phone' => $settings->phone,
            'address' => $settings->address,
            'academicYear' => $settings->academic_year,
            'currency' => $settings->currency,
            'timezone' => $settings->timezone,
            'attendanceThreshold' => (int) $settings->attendance_threshold,
            'feeDueDay' => (int) $settings->fee_due_day,
            'emailNotifications' => (int) $settings->email_notifications,
            'smsNotifications' => (int) $settings->sms_notifications,
            'weeklyReports' => (int) $settings->weekly_reports,
            'updatedAt' => $settings->updated_at?->toISOString(),
        ];
    }
}
