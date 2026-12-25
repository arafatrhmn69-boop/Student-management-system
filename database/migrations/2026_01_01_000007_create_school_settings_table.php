<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('school_settings', function (Blueprint $table) {
            $table->integer('id')->primary()->default(1);
            $table->string('school_name', 160)->default('Northstar Academy');
            $table->string('email', 160)->default('admin@northstar.edu');
            $table->string('phone', 32)->default('+1 (555) 100-2026');
            $table->string('address')->default('120 Education Lane, Springfield');
            $table->string('academic_year', 24)->default('2026–2027');
            $table->string('currency', 12)->default('USD');
            $table->string('timezone', 64)->default('America/New_York');
            $table->integer('attendance_threshold')->default(85);
            $table->integer('fee_due_day')->default(10);
            $table->integer('email_notifications')->default(1);
            $table->integer('sms_notifications')->default(0);
            $table->integer('weekly_reports')->default(1);
            $table->timestampTz('updated_at')->useCurrent();
        });

        DB::statement("ALTER TABLE school_settings ADD CONSTRAINT school_settings_id_singleton_check CHECK (id = 1)");
        DB::statement("ALTER TABLE school_settings ADD CONSTRAINT school_settings_ranges_check CHECK (attendance_threshold BETWEEN 0 AND 100 AND fee_due_day BETWEEN 1 AND 31)");
    }

    public function down(): void
    {
        Schema::dropIfExists('school_settings');
    }
};
