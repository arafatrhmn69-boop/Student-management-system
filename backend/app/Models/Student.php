<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Student extends Model
{
    use HasFactory;

    public const UPDATED_AT = null;

    protected $fillable = [
        'student_id',
        'first_name',
        'last_name',
        'email',
        'phone',
        'gender',
        'date_of_birth',
        'grade',
        'section',
        'status',
        'address',
        'guardian_name',
        'guardian_phone',
        'enrollment_date',
        'total_fees',
        'paid_fees',
        'avatar_color',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'date_of_birth' => 'string',
            'enrollment_date' => 'string',
            'total_fees' => 'integer',
            'paid_fees' => 'integer',
            'created_at' => 'datetime',
        ];
    }

    public function enrollments()
    {
        return $this->hasMany(Enrollment::class);
    }

    public function attendance()
    {
        return $this->hasMany(Attendance::class);
    }

    public function payments()
    {
        return $this->hasMany(Payment::class);
    }

    public function grades()
    {
        return $this->hasMany(Grade::class);
    }
}
