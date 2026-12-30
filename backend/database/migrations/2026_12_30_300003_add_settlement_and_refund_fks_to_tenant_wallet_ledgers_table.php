<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tenant_wallet_ledgers', function (Blueprint $table): void {
            $table->foreign('settlement_id', 'fk_wallet_ledgers_settlement')
                ->references('id')
                ->on('settlements')
                ->nullOnDelete();

            $table->foreign('refund_id', 'fk_wallet_ledgers_refund')
                ->references('id')
                ->on('refunds')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('tenant_wallet_ledgers', function (Blueprint $table): void {
            $table->dropForeign('fk_wallet_ledgers_settlement');
            $table->dropForeign('fk_wallet_ledgers_refund');
        });
    }
};
