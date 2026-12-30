<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\TenantOrderStatus;
use App\Models\TenantOrder;
use Carbon\CarbonImmutable;

final class EtaCalculatorService
{
    /**
     * Menghitung estimasi waktu siap dinamis per stan berdasarkan:
     * max(prep_time_minutes item stan) + (antrean KDS aktif ['received', 'cooking'] × menit/antrean).
     *
     * @param  array<int, int>  $basePrepMinutesByTenantId  Map [tenant_id => max_prep_time_minutes]
     * @return array{
     *     minutes_per_queue: int,
     *     max_estimated_prep_minutes: int,
     *     total_active_queue_count: int,
     *     overall_estimated_ready_at: ?CarbonImmutable,
     *     by_tenant: array<int, array{
     *         base_prep_minutes: int,
     *         active_queue_count: int,
     *         queue_delay_minutes: int,
     *         minutes_per_queue: int,
     *         estimated_prep_minutes: int,
     *         estimated_ready_at: CarbonImmutable
     *     }>
     * }
     */
    public function calculateForTenants(array $basePrepMinutesByTenantId, ?CarbonImmutable $now = null): array
    {
        $minutesPerQueue = max(1, (int) config('eatsy.eta_minutes_per_active_order', 3));
        $defaultPrep = max(1, (int) config('eatsy.default_prep_minutes', 10));
        $referenceNow = $now ?? CarbonImmutable::now();

        if ($basePrepMinutesByTenantId === []) {
            return [
                'minutes_per_queue' => $minutesPerQueue,
                'max_estimated_prep_minutes' => 0,
                'total_active_queue_count' => 0,
                'overall_estimated_ready_at' => null,
                'by_tenant' => [],
            ];
        }

        $tenantIds = array_map('intval', array_keys($basePrepMinutesByTenantId));
        $activeQueueCounts = $this->getActiveQueueCounts($tenantIds);

        $byTenant = [];
        $maxEstimatedPrep = 0;
        $totalActiveQueue = 0;

        foreach ($basePrepMinutesByTenantId as $tenantId => $rawBasePrep) {
            $id = (int) $tenantId;
            $basePrep = max(1, $rawBasePrep > 0 ? $rawBasePrep : $defaultPrep);
            $activeQueue = (int) ($activeQueueCounts[$id] ?? 0);
            $queueDelay = $activeQueue * $minutesPerQueue;
            $estimatedPrep = max(1, $basePrep + $queueDelay);

            $byTenant[$id] = [
                'base_prep_minutes' => $basePrep,
                'active_queue_count' => $activeQueue,
                'queue_delay_minutes' => $queueDelay,
                'minutes_per_queue' => $minutesPerQueue,
                'estimated_prep_minutes' => $estimatedPrep,
                'estimated_ready_at' => $referenceNow->addMinutes($estimatedPrep),
            ];

            $maxEstimatedPrep = max($maxEstimatedPrep, $estimatedPrep);
            $totalActiveQueue += $activeQueue;
        }

        return [
            'minutes_per_queue' => $minutesPerQueue,
            'max_estimated_prep_minutes' => $maxEstimatedPrep,
            'total_active_queue_count' => $totalActiveQueue,
            'overall_estimated_ready_at' => $referenceNow->addMinutes($maxEstimatedPrep),
            'by_tenant' => $byTenant,
        ];
    }

    /**
     * Menghitung jumlah pesanan aktif ('received', 'cooking') di KDS masing-masing stan.
     *
     * @param  list<int>  $tenantIds
     * @return array<int, int>
     */
    public function getActiveQueueCounts(array $tenantIds): array
    {
        if ($tenantIds === []) {
            return [];
        }

        /** @var array<int|string, int|string> $rows */
        $rows = TenantOrder::query()
            ->selectRaw('tenant_id, COUNT(*) as active_count')
            ->whereIn('tenant_id', $tenantIds)
            ->whereIn('status', [
                TenantOrderStatus::Received->value,
                TenantOrderStatus::Cooking->value,
            ])
            ->groupBy('tenant_id')
            ->pluck('active_count', 'tenant_id')
            ->all();

        $counts = [];
        foreach ($rows as $tenantId => $count) {
            $counts[(int) $tenantId] = (int) $count;
        }

        return $counts;
    }

    /**
     * Mengembalikan minimal jeda waktu (menit) untuk pre-order berdasarkan konfigurasi & ETA dinamis.
     */
    public function resolveMinimumPreOrderLeadMinutes(int $maxOverallEtaMinutes): int
    {
        $configuredLead = max(1, (int) config('eatsy.preorder_min_lead_minutes', 15));

        return max($configuredLead, max(1, $maxOverallEtaMinutes));
    }
}
