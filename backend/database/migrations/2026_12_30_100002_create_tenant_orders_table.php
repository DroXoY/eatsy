<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tenant_orders', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('order_id')->constrained('orders')->cascadeOnDelete();
            $table->foreignId('tenant_id')->constrained('tenants')->restrictOnDelete();
            $table->string('pickup_code', 16)->unique();
            $table->enum('status', [
                'pending_payment',
                'received',
                'cooking',
                'ready',
                'picked_up',
                'cancelled',
            ])->default('pending_payment');
            $table->unsignedBigInteger('subtotal_amount');
            $table->unsignedBigInteger('commission_amount')->default(0);
            $table->unsignedBigInteger('net_tenant_amount');
            $table->unsignedSmallInteger('estimated_prep_minutes');
            $table->timestamp('estimated_ready_at')->nullable();
            $table->timestamp('received_at')->nullable();
            $table->timestamp('cooking_at')->nullable();
            $table->timestamp('ready_at')->nullable();
            $table->timestamp('picked_up_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->string('cancel_reason', 255)->nullable();
            $table->timestamps();

            $table->unique(['order_id', 'tenant_id'], 'uq_tenant_order_per_master');
            $table->index(['tenant_id', 'status', 'created_at'], 'idx_kds_active');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tenant_orders');
    }
};
