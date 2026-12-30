<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\LedgerEntryType;
use App\Enums\SettlementStatus;
use App\Enums\TenantOrderStatus;
use App\Exceptions\DomainException;
use App\Models\Settlement;
use App\Models\Tenant;
use App\Models\TenantOrder;
use App\Models\TenantWalletLedger;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Collection;

final class FinanceSummaryService
{
    public function __construct(
        private readonly EscrowBalanceService $escrowBalanceService,
    ) {}

    /**
     * Menghasilkan rekap penjualan harian, ringkasan keuangan, dan riwayat mutasi ledger tenant (PBI-16).
     *
     * @return array{
     *     tenant: Tenant,
     *     period: array{date_from: string, date_to: string, timezone: string},
     *     summary: array<string, int>,
     *     daily_recap: list<array<string, int|string>>,
     *     ledgers: Collection<int, TenantWalletLedger>
     * }
     */
    public function getTenantSummary(Tenant $tenant, ?string $rawDateFrom = null, ?string $rawDateTo = null): array
    {
        $tenant->refresh();

        $timezone = (string) config('eatsy.canteen_timezone', 'Asia/Jakarta');
        $appTimezone = (string) config('app.timezone', 'UTC');
        $todayLocal = CarbonImmutable::now($timezone)->startOfDay();

        try {
            $toLocal = ($rawDateTo !== null && trim($rawDateTo) !== '')
                ? CarbonImmutable::parse($rawDateTo, $timezone)->startOfDay()
                : $todayLocal;

            $fromLocal = ($rawDateFrom !== null && trim($rawDateFrom) !== '')
                ? CarbonImmutable::parse($rawDateFrom, $timezone)->startOfDay()
                : $toLocal->subDays(6);
        } catch (\Throwable) {
            throw new DomainException('Format rentang tanggal tidak valid (gunakan YYYY-MM-DD).', 422, 'INVALID_DATE_RANGE');
        }

        if ($fromLocal->greaterThan($toLocal)) {
            throw new DomainException('Tanggal awal tidak boleh lebih besar dari tanggal akhir.', 422, 'INVALID_DATE_RANGE');
        }

        if ($fromLocal->diffInDays($toLocal) > 90) {
            throw new DomainException('Rentang rekap maksimal 90 hari dalam satu permintaan.', 422, 'DATE_RANGE_TOO_WIDE');
        }

        $startUtc = $fromLocal->startOfDay()->setTimezone($appTimezone);
        $endUtc = $toLocal->endOfDay()->setTimezone($appTimezone);

        $allLedgers = TenantWalletLedger::query()
            ->with(['tenantOrder:id,pickup_code,commission_amount', 'settlement:id,settlement_code'])
            ->where('tenant_id', $tenant->id)
            ->whereBetween('created_at', [$startUtc, $endUtc])
            ->latest('id')
            ->get();

        $paidOrdersInRange = TenantOrder::query()
            ->with(['items:id,tenant_order_id,quantity'])
            ->where('tenant_id', $tenant->id)
            ->whereNotNull('received_at')
            ->whereBetween('received_at', [$startUtc, $endUtc])
            ->get();

        $grossSales = 0;
        $commissionTotal = 0;
        $refundDeduction = 0;
        $settlementPayout = 0;

        /** @var array<string, array{date: string, orders_count: int, portions_sold: int, gross_amount: int, commission_amount: int, refund_deduction_amount: int, net_amount: int}> $dailyMap */
        $dailyMap = [];

        $ensureDay = static function (string $dayKey) use (&$dailyMap): void {
            if (! isset($dailyMap[$dayKey])) {
                $dailyMap[$dayKey] = [
                    'date' => $dayKey,
                    'orders_count' => 0,
                    'portions_sold' => 0,
                    'gross_amount' => 0,
                    'commission_amount' => 0,
                    'refund_deduction_amount' => 0,
                    'net_amount' => 0,
                ];
            }
        };

        // Kumpulkan tenant_order_id yang memiliki refund_debit pada rentang ini agar komisi order batal tidak dihitung ganda
        $refundedOrderIdsInRange = [];
        foreach ($allLedgers as $ledger) {
            if ($ledger->entry_type === LedgerEntryType::RefundDebit && $ledger->tenant_order_id !== null) {
                $refundedOrderIdsInRange[$ledger->tenant_order_id] = true;
            }
        }

        $commissionOrderIdsInRange = [];
        foreach ($allLedgers as $ledger) {
            if ($ledger->entry_type === LedgerEntryType::CommissionDebit && $ledger->tenant_order_id !== null) {
                $commissionOrderIdsInRange[$ledger->tenant_order_id] = true;
            }
        }

        foreach ($allLedgers as $ledger) {
            $dayKey = $ledger->created_at->setTimezone($timezone)->format('Y-m-d');

            match ($ledger->entry_type) {
                LedgerEntryType::EscrowCredit => (function () use (&$grossSales, &$dailyMap, $ensureDay, $dayKey, $ledger): void {
                    $grossSales += $ledger->amount;
                    $ensureDay($dayKey);
                    $dailyMap[$dayKey]['gross_amount'] += $ledger->amount;
                })(),
                LedgerEntryType::CommissionDebit => (function () use (&$commissionTotal, &$dailyMap, $ensureDay, $dayKey, $ledger, $refundedOrderIdsInRange): void {
                    // Jika sub-order dibatalkan pada rentang ini, komisi sudah tercakup dalam potongan refund kotor
                    if ($ledger->tenant_order_id !== null && isset($refundedOrderIdsInRange[$ledger->tenant_order_id])) {
                        return;
                    }
                    $absAmount = abs($ledger->amount);
                    $commissionTotal += $absAmount;
                    $ensureDay($dayKey);
                    $dailyMap[$dayKey]['commission_amount'] += $absAmount;
                })(),
                LedgerEntryType::RefundDebit => (function () use (&$refundDeduction, &$dailyMap, $ensureDay, $dayKey, $ledger, $commissionOrderIdsInRange): void {
                    $absAmount = abs($ledger->amount);
                    if (
                        $ledger->tenant_order_id !== null
                        && isset($commissionOrderIdsInRange[$ledger->tenant_order_id])
                        && $ledger->tenantOrder !== null
                    ) {
                        $absAmount += (int) $ledger->tenantOrder->commission_amount;
                    }
                    $refundDeduction += $absAmount;
                    $ensureDay($dayKey);
                    $dailyMap[$dayKey]['refund_deduction_amount'] += $absAmount;
                })(),
                LedgerEntryType::SettlementPayout => (function () use (&$settlementPayout, $ledger): void {
                    $settlementPayout += abs($ledger->amount);
                })(),
            };
        }

        $ordersCount = 0;
        $cancelledOrdersCount = 0;
        $portionsSold = 0;

        foreach ($paidOrdersInRange as $subOrder) {
            $dayKey = ($subOrder->received_at ?? $subOrder->created_at)?->setTimezone($timezone)->format('Y-m-d');
            if ($dayKey === null) {
                continue;
            }

            if ($subOrder->status === TenantOrderStatus::Cancelled) {
                $cancelledOrdersCount++;

                continue;
            }

            $qty = (int) $subOrder->items->sum('quantity');
            $ordersCount++;
            $portionsSold += $qty;

            $ensureDay($dayKey);
            $dailyMap[$dayKey]['orders_count']++;
            $dailyMap[$dayKey]['portions_sold'] += $qty;
        }

        foreach ($dailyMap as $dayKey => $row) {
            $dailyMap[$dayKey]['net_amount'] = $row['gross_amount'] - $row['commission_amount'] - $row['refund_deduction_amount'];
        }

        krsort($dailyMap);

        $escrowHeldAmount = $this->escrowBalanceService->heldAmountForTenant($tenant->id);

        $pendingSettlementAmount = (int) Settlement::query()
            ->where('tenant_id', $tenant->id)
            ->whereIn('status', [SettlementStatus::Pending->value, SettlementStatus::Processing->value])
            ->sum('net_payout_amount');

        $netSales = $grossSales - $commissionTotal - $refundDeduction;
        $availableBalance = $this->escrowBalanceService->computeAvailableBalance(
            $tenant->current_balance,
            $escrowHeldAmount,
            $pendingSettlementAmount,
        );

        $periodEscrowHeldAmount = $this->escrowBalanceService->heldAmountForTenantInRange(
            $tenant->id,
            $startUtc,
            $endUtc,
        );

        $periodSettledAmount = (int) Settlement::query()
            ->where('tenant_id', $tenant->id)
            ->whereIn('status', [
                SettlementStatus::Pending->value,
                SettlementStatus::Processing->value,
                SettlementStatus::Paid->value,
            ])
            ->whereDate('period_start', '<=', $toLocal->format('Y-m-d'))
            ->whereDate('period_end', '>=', $fromLocal->format('Y-m-d'))
            ->sum('net_payout_amount');

        $periodAvailableBalance = min(
            $availableBalance,
            max(0, $netSales - $periodEscrowHeldAmount - $periodSettledAmount),
        );

        return [
            'tenant' => $tenant,
            'period' => [
                'date_from' => $fromLocal->format('Y-m-d'),
                'date_to' => $toLocal->format('Y-m-d'),
                'timezone' => $timezone,
            ],
            'summary' => [
                'gross_sales_amount' => $grossSales,
                'commission_amount' => $commissionTotal,
                'refund_deduction_amount' => $refundDeduction,
                'net_sales_amount' => $netSales,
                'settlement_payout_amount' => $settlementPayout,
                'orders_count' => $ordersCount,
                'cancelled_orders_count' => $cancelledOrdersCount,
                'portions_sold' => $portionsSold,
                'current_balance' => $tenant->current_balance,
                'escrow_held_amount' => $escrowHeldAmount,
                'pending_settlement_amount' => $pendingSettlementAmount,
                'available_balance' => $availableBalance,
                'period_escrow_held_amount' => $periodEscrowHeldAmount,
                'period_settled_amount' => $periodSettledAmount,
                'period_available_balance' => $periodAvailableBalance,
            ],
            'daily_recap' => array_values($dailyMap),
            'ledgers' => $allLedgers->take(50)->values(),
        ];
    }
}
