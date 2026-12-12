<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class SchoolSetting extends Model
{
    use HasFactory;

    protected $table = 'school_settings';

    public const CREATED_AT = null;

    protected $fillable = [
        'id',
        'school_name',
        'email',
        'phone',
        'address',
        'academic_year',
        'currency',
        'timezone',
        'attendance_threshold',
        'fee_due_day',
        'email_notifications',
        'sms_notifications',
        'weekly_reports',
        'updated_at',
    ];

    protected function casts(): array
    {
        return [
            'id' => 'integer',
            'attendance_threshold' => 'integer',
            'fee_due_day' => 'integer',
            'email_notifications' => 'integer',
            'sms_notifications' => 'integer',
            'weekly_reports' => 'integer',
            'updated_at' => 'datetime',
        ];
    }
}
