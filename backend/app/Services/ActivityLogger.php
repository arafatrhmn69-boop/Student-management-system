<?php

namespace App\Services;

use App\Models\Activity;

class ActivityLogger
{
    public function log(string $type, string $title, string $description): void
    {
        Activity::create([
            'type' => $type,
            'title' => $title,
            'description' => $description,
        ]);
    }
}
