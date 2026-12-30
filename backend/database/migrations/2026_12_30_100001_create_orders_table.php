<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('orders', function (Blueprint $table): void {
            $table->id();
            $table->string('order_code', 30)->unique();
            $table->foreignId('user_id')->constrained('users')->restrictOnDelete();
            $table->enum('order_type', ['self_order', 'pre_order'])->default('self_order');
            $table->string('table_number', 20)->nullable();
            $table->enum('pickup_mode', ['asap', 'scheduled'])->default('asap');
            $table->timestamp('scheduled_pickup_at')->nullable();
            $table->timestamp('estimated_ready_at')->nullable();
            $table->unsignedBigInteger('subtotal_amount');
            $table->unsignedBigInteger('service_fee_amount')->default(1000);
            $table->unsignedBigInteger('total_amount');
            $table->enum('payment_status', [
                'pending',
                'paid',
                'expired',
                'failed',
                'partially_refunded',
                'refunded',
            ])->default('pending')->index();
            $table->enum('overall_status', [
                'pending_payment',
                'in_progress',
                'ready',
                'completed',
                'cancelled',
            ])->default('pending_payment')->index();
            $table->string('idempotency_key', 64)->unique();
            $table->timestamps();

            $table->index('created_at', 'idx_orders_created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('orders');
    }
};
