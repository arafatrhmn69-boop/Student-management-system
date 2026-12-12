<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('enrollments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained('students')->cascadeOnDelete();
            $table->foreignId('course_id')->constrained('courses')->cascadeOnDelete();
            $table->string('status', 20)->default('enrolled');
            $table->date('enrolled_at');
            $table->timestampTz('created_at')->useCurrent();

            $table->unique(['student_id', 'course_id'], 'enrollments_unique_idx');
            $table->index(['course_id', 'status', 'student_id'], 'enrollments_course_status_idx');
        });

        DB::statement("ALTER TABLE enrollments ADD CONSTRAINT enrollments_status_check CHECK (status IN ('enrolled', 'dropped', 'completed'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('enrollments');
    }
};
