<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('attendance', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained('students')->cascadeOnDelete();
            $table->foreignId('course_id')->constrained('courses')->cascadeOnDelete();
            $table->date('attendance_date');
            $table->string('status', 20);
            $table->text('note')->default('');
            $table->timestampTz('created_at')->useCurrent();

            $table->unique(['student_id', 'course_id', 'attendance_date'], 'attendance_unique_record_idx');
            $table->index(['course_id', 'attendance_date'], 'attendance_course_date_idx');
            $table->index(['student_id', 'attendance_date'], 'attendance_student_date_idx');
        });

        DB::statement("ALTER TABLE attendance ADD CONSTRAINT attendance_status_check CHECK (status IN ('present', 'late', 'absent', 'excused'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('attendance');
    }
};
