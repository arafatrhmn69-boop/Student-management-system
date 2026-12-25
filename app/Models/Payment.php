<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Payment extends Model
{
    use HasFactory;

    public const UPDATED_AT = null;

    protected $fillable = [
        'student_id',
        'amount',
        'method',
        'status',
        'reference',
        'paid_at',
        'description',
    ];

    protected function casts(): array
    {
        return [
            'student_id' => 'integer',
            'amount' => 'integer',
            'paid_at' => 'string',
            'created_at' => 'datetime',
        ];
    }

    public function student()
    {
        return $this->belongsTo(Student::class);
    }
}
