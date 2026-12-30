<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\LedgerEntryType;
use App\Models\Order;
use App\Models\Tenant;
use App\Models\TenantOrder;
use App\Models\TenantWalletLedger;

final class SplitPaymentService
{
    /**
     * Memecah pembayaran lunas per stan ke buku besar immutable & saldo tenant.
     * Wajib dipanggil dari dalam DB::transaction().
     */
    public function distributeForOrder(Order $order): void
    {
        $tenantOrders = $order->tenantOrders()
            ->orderBy('tenant_id')
            ->get();

        foreach ($tenantOrders as $tenantOrder) {
            $this->creditTenantOrder($tenantOrder);
        }
    }

    private function creditTenantOrder(TenantOrder $tenantOrder): void
    {
        // Guard idempotensi: jangan pernah kredit 2x untuk sub-order yang sama
        $alreadyCredited = TenantWalletLedger::query()
            ->where('tenant_order_id', $tenantOrder->id)
            ->where('entry_type', LedgerEntryType::EscrowCredit)
            ->exists();

        if ($alreadyCredited) {
            return;
        }

        /** @var Tenant $tenant */
        $tenant = Tenant::query()
            ->whereKey($tenantOrder->tenant_id)
            ->lockForUpdate()
            ->firstOrFail();

        $now = now();
        $balanceAfterCredit = $tenant->current_balance + $tenantOrder->subtotal_amount;

        TenantWalletLedger::query()->create([
            'tenant_id' => $tenant->id,
            'tenant_order_id' => $tenantOrder->id,
            'entry_type' => LedgerEntryType::EscrowCredit,
            'amount' => $tenantOrder->subtotal_amount,
            'balance_after' => $balanceAfterCredit,
            'description' => "Escrow penjualan {$tenantOrder->pickup_code}",
            'created_at' => $now,
        ]);

        $finalBalance = $balanceAfterCredit;

        if ($tenantOrder->commission_amount > 0) {
            $finalBalance = $balanceAfterCredit - $tenantOrder->commission_amount;

            TenantWalletLedger::query()->create([
                'tenant_id' => $tenant->id,
                'tenant_order_id' => $tenantOrder->id,
                'entry_type' => LedgerEntryType::CommissionDebit,
                'amount' => -$tenantOrder->commission_amount,
                'balance_after' => $finalBalance,
                'description' => "Komisi platform {$tenantOrder->pickup_code}",
                'created_at' => $now,
            ]);
        }

        $tenant->current_balance = $finalBalance;
        $tenant->save();
    }
}
