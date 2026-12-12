<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Event extends Model
{
    use HasFactory;

    protected $table = 'events';

    public const UPDATED_AT = null;

    protected $fillable = [
        'title',
        'description',
        'event_date',
        'start_time',
        'end_time',
        'location',
        'category',
        'color',
    ];

    protected function casts(): array
    {
        return [
            'event_date' => 'string',
            'created_at' => 'datetime',
        ];
    }
}
