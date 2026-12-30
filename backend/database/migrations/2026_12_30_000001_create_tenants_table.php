<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tenants', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('owner_user_id')->unique()->constrained('users')->restrictOnDelete();
            $table->string('name', 100);
            $table->string('slug', 120)->unique();
            $table->string('specialty', 120)->nullable();
            $table->string('initials', 4);
            $table->string('badge_color', 7)->default('#ffede6');
            $table->boolean('is_open')->default(true)->index();
            $table->boolean('is_active')->default(true)->index();
            $table->time('open_time')->default('08:00:00');
            $table->time('close_time')->default('16:00:00');
            $table->unsignedSmallInteger('default_prep_minutes')->default(10);
            $table->unsignedSmallInteger('commission_rate_bps')->default(0);
            $table->string('bank_name', 60)->nullable();
            $table->string('bank_account_number', 50)->nullable();
            $table->string('bank_account_name', 120)->nullable();
            $table->bigInteger('current_balance')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tenants');
    }
};
