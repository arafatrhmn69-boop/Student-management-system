<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('auth_users', function (Blueprint $table) {
            $table->id();
            $table->string('email', 160);
            $table->string('name', 120);
            $table->text('password_hash');
            $table->string('role', 20)->default('student');
            $table->string('title', 120)->nullable();
            $table->string('avatar_color', 24)->default('violet');
            $table->foreignId('student_id')->nullable()->constrained('students')->cascadeOnDelete();
            $table->string('status', 20)->default('active');
            $table->timestampTz('last_login_at')->nullable();
            $table->timestampTz('created_at')->useCurrent();
            $table->timestampTz('updated_at')->useCurrent();
            $table->unique('email', 'auth_users_email_idx');
            $table->index(['role', 'status'], 'auth_users_role_status_idx');
        });

        DB::statement("ALTER TABLE auth_users ADD CONSTRAINT auth_users_role_check CHECK (role IN ('admin', 'teacher', 'student'))");
        DB::statement("ALTER TABLE auth_users ADD CONSTRAINT auth_users_status_check CHECK (status IN ('active', 'inactive'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('auth_users');
    }
};
