<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\TenantOrderStatus;
use App\Models\TenantOrder;
use Carbon\CarbonInterface;

final class EscrowBalanceService
{
    /**
     * Status pesanan yang sudah lunas dibayar namun belum diambil mahasiswa.
     * Dana dari status ini tetap ditahan di escrow dan belum boleh dicairkan.
     *
     * @var list<string>
     */
    private const HELD_STATUSES = [
        TenantOrderStatus::Received->value,
        TenantOrderStatus::Cooking->value,
        TenantOrderStatus::Ready->value,
    ];

    /**
     * Menghitung total saldo bersih (net_tenant_amount) yang masih tertahan di escrow
     * untuk satu tenant karena pesanan belum berstatus Sudah Diambil (picked_up).
     */
    public function heldAmountForTenant(int $tenantId, bool $lockForUpdate = false): int
    {
        $query = TenantOrder::query()
            ->where('tenant_id', $tenantId)
            ->whereIn('status', self::HELD_STATUSES);

        if ($lockForUpdate) {
            $query->lockForUpdate();
        }

        return (int) $query->sum('net_tenant_amount');
    }

    /**
     * Menghitung total saldo bersih yang masih tertahan di escrow untuk satu tenant
     * khusus pesanan yang masuk pada rentang waktu tertentu.
     */
    public function heldAmountForTenantInRange(
        int $tenantId,
        CarbonInterface $startUtc,
        CarbonInterface $endUtc,
        bool $lockForUpdate = false,
    ): int {
        $query = TenantOrder::query()
            ->where('tenant_id', $tenantId)
            ->whereIn('status', self::HELD_STATUSES)
            ->whereBetween('received_at', [$startUtc, $endUtc]);

        if ($lockForUpdate) {
            $query->lockForUpdate();
        }

        return (int) $query->sum('net_tenant_amount');
    }

    /**
     * Mengambil peta [tenant_id => total_escrow_tertahan] dalam 1 query agregat (hindari N+1).
     *
     * @return array<int, int>
     */
    public function heldAmountsByTenant(): array
    {
        return TenantOrder::query()
            ->selectRaw('tenant_id, SUM(net_tenant_amount) as held_sum')
            ->whereIn('status', self::HELD_STATUSES)
            ->groupBy('tenant_id')
            ->pluck('held_sum', 'tenant_id')
            ->map(static fn (mixed $value): int => (int) $value)
            ->all();
    }

    /**
     * Saldo yang benar-benar siap dicairkan = saldo berjalan - dana tertahan escrow - pencairan pending.
     */
    public function computeAvailableBalance(
        int $currentBalance,
        int $escrowHeldAmount,
        int $pendingSettlementAmount = 0,
    ): int {
        return max(0, $currentBalance - $escrowHeldAmount - $pendingSettlementAmount);
    }
}
