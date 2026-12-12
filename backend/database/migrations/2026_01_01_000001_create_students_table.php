<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('students', function (Blueprint $table) {
            $table->id(); // serial/bigint identity in PG via Laravel; compatible
            $table->string('student_id', 24)->unique();
            $table->string('first_name', 80);
            $table->string('last_name', 80);
            $table->string('email', 160)->unique();
            $table->string('phone', 32);
            $table->string('gender', 20);
            $table->date('date_of_birth');
            $table->string('grade', 40);
            $table->string('section', 20);
            $table->string('status', 20)->default('active');
            $table->text('address');
            $table->string('guardian_name', 120);
            $table->string('guardian_phone', 32);
            $table->date('enrollment_date');
            $table->integer('total_fees')->default(0);
            $table->integer('paid_fees')->default(0);
            $table->string('avatar_color', 24)->default('violet');
            $table->text('notes')->default('');
            $table->timestampTz('created_at')->useCurrent();

            $table->index(['status', 'grade', 'id'], 'students_status_grade_idx');
            $table->index(['last_name', 'first_name'], 'students_name_idx');
        });

        DB::statement("ALTER TABLE students ADD CONSTRAINT students_fees_nonnegative_check CHECK (total_fees >= 0 AND paid_fees >= 0 AND paid_fees <= total_fees)");
        DB::statement("ALTER TABLE students ADD CONSTRAINT students_status_check CHECK (status IN ('active', 'inactive', 'graduated', 'transferred'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('students');
    }
};
