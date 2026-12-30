<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('settlements', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->restrictOnDelete();
            $table->string('settlement_code', 30)->unique();
            $table->date('period_start');
            $table->date('period_end');
            $table->unsignedBigInteger('gross_amount');
            $table->unsignedBigInteger('commission_amount')->default(0);
            $table->unsignedBigInteger('refund_deduction_amount')->default(0);
            $table->unsignedBigInteger('net_payout_amount');
            $table->enum('status', ['pending', 'processing', 'paid', 'failed'])->default('pending')->index();
            $table->string('proof_reference', 255)->nullable();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();

            $table->index(['tenant_id', 'status', 'created_at'], 'idx_settlements_tenant_status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('settlements');
    }
};
