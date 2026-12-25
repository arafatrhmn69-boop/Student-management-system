<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('activities', function (Blueprint $table) {
            $table->id();
            $table->string('type', 32);
            $table->string('title', 160);
            $table->text('description');
            $table->timestampTz('created_at')->useCurrent();

            $table->index('created_at', 'activities_created_at_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('activities');
    }
};
