<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('events', function (Blueprint $table) {
            $table->id();
            $table->string('title', 160);
            $table->text('description');
            $table->date('event_date');
            $table->string('start_time', 12);
            $table->string('end_time', 12);
            $table->string('location', 120);
            $table->string('category', 40);
            $table->string('color', 24)->default('violet');
            $table->timestampTz('created_at')->useCurrent();

            $table->index('event_date', 'events_date_idx');
        });

        //DB::statement("ALTER TABLE events ADD CONSTRAINT events_time_order_check CHECK (start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' AND end_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' AND end_time > start_time)");
    }

    public function down(): void
    {
        Schema::dropIfExists('events');
    }
};
