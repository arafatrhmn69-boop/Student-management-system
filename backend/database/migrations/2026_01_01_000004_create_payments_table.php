<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained('students')->cascadeOnDelete();
            $table->integer('amount');
            $table->string('method', 32);
            $table->string('status', 20)->default('paid');
            $table->string('reference', 60);
            $table->date('paid_at');
            $table->text('description')->default('');
            $table->timestampTz('created_at')->useCurrent();

            $table->index(['student_id', 'paid_at'], 'payments_student_paid_idx');
            $table->index('paid_at', 'payments_paid_at_idx');
        });

        DB::statement("ALTER TABLE payments ADD CONSTRAINT payments_amount_positive_check CHECK (amount > 0)");
        DB::statement("ALTER TABLE payments ADD CONSTRAINT payments_status_check CHECK (status IN ('paid', 'partial', 'pending', 'refunded'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('payments');
    }
};
