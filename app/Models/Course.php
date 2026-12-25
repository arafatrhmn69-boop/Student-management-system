<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Course extends Model
{
    use HasFactory;

    public const UPDATED_AT = null;

    protected $fillable = [
        'name',
        'code',
        'instructor',
        'instructor_email',
        'color',
        'credits',
        'schedule',
        'room',
        'capacity',
        'enrolled',
        'status',
        'description',
    ];

    protected function casts(): array
    {
        return [
            'credits' => 'integer',
            'capacity' => 'integer',
            'enrolled' => 'integer',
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

    public function grades()
    {
        return $this->hasMany(Grade::class);
    }
}
