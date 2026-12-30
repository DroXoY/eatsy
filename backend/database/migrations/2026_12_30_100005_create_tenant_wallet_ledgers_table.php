<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tenant_wallet_ledgers', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->restrictOnDelete();
            $table->foreignId('tenant_order_id')->nullable()->constrained('tenant_orders')->nullOnDelete();
            // Foreign key ke settlements & refunds ditambahkan pada Sprint 4 saat tabel terkait dibuat.
            $table->unsignedBigInteger('settlement_id')->nullable()->index();
            $table->unsignedBigInteger('refund_id')->nullable()->index();
            $table->enum('entry_type', [
                'escrow_credit',
                'commission_debit',
                'refund_debit',
                'settlement_payout',
            ]);
            $table->bigInteger('amount');
            $table->bigInteger('balance_after');
            $table->string('description', 255);
            $table->timestamp('created_at')->useCurrent();

            $table->index(['tenant_id', 'created_at'], 'idx_ledger_tenant_date');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tenant_wallet_ledgers');
    }
};
