<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('courses', function (Blueprint $table) {
            $table->id();
            $table->string('name', 120);
            $table->string('code', 24)->unique();
            $table->string('instructor', 120);
            $table->string('instructor_email', 160);
            $table->string('color', 24)->default('violet');
            $table->integer('credits')->default(3);
            $table->string('schedule', 120);
            $table->string('room', 60);
            $table->integer('capacity')->default(40);
            $table->integer('enrolled')->default(0);
            $table->string('status', 20)->default('active');
            $table->text('description')->default('');
            $table->timestampTz('created_at')->useCurrent();

            $table->index('status', 'courses_status_idx');
            $table->index('instructor_email', 'courses_instructor_email_idx');
        });

        DB::statement("ALTER TABLE courses ADD CONSTRAINT courses_capacity_check CHECK (capacity > 0 AND credits > 0)");
        DB::statement("ALTER TABLE courses ADD CONSTRAINT courses_status_check CHECK (status IN ('active', 'inactive', 'archived'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('courses');
    }
};
