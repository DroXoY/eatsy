<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('stock_movements', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('menu_id')->constrained('menus')->cascadeOnDelete();
            // Foreign key ke tenant_orders akan ditambahkan pada migrasi Sprint 2 saat tabel tenant_orders dibuat.
            $table->unsignedBigInteger('tenant_order_id')->nullable()->index();
            $table->foreignId('actor_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->integer('change_qty');
            $table->unsignedInteger('stock_before');
            $table->unsignedInteger('stock_after');
            $table->enum('reason', [
                'order_reserved',
                'order_expired',
                'order_cancelled',
                'manual_restock',
                'manual_adjust',
            ]);
            $table->timestamp('created_at')->useCurrent();

            $table->index(['menu_id', 'created_at'], 'idx_stock_menu_date');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('stock_movements');
    }
};
