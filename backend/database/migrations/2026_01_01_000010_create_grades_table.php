<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grades', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained('students')->cascadeOnDelete();
            $table->foreignId('course_id')->constrained('courses')->cascadeOnDelete();
            $table->string('assignment', 120);
            $table->integer('score');
            $table->integer('max_score')->default(100);
            $table->string('term', 32)->default('Term 1');
            $table->text('feedback')->default('');
            $table->string('recorded_by', 160)->default('');
            $table->timestampTz('created_at')->useCurrent();
            $table->timestampTz('updated_at')->useCurrent();

            $table->unique(['student_id', 'course_id', 'assignment', 'term'], 'grades_unique_idx');
            $table->index(['course_id', 'term'], 'grades_course_term_idx');
            $table->index(['student_id', 'updated_at'], 'grades_student_updated_idx');
        });

        DB::statement("ALTER TABLE grades ADD CONSTRAINT grades_score_range_check CHECK (max_score > 0 AND score >= 0 AND score <= max_score)");
    }

    public function down(): void
    {
        Schema::dropIfExists('grades');
    }
};
