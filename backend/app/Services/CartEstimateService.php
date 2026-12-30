<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\OrderType;
use App\Enums\PickupMode;
use App\Models\Menu;
use App\Models\Tenant;
use Carbon\CarbonImmutable;

final class CartEstimateService
{
    public function __construct(
        private readonly ScheduleValidationService $scheduleValidationService,
        private readonly EtaCalculatorService $etaCalculatorService,
    ) {}

    /**
     * @param  array<int, array{menu_id: int, quantity: int}>  $requestedItems
     * @param  array{
     *     order_type?: string|null,
     *     table_number?: string|null,
     *     pickup_mode?: string|null,
     *     scheduled_pickup_at?: string|null
     * }  $context
     * @return array<string, mixed>
     */
    public function estimate(array $requestedItems, array $context = []): array
    {
        $aggregatedQtyByMenuId = [];
        foreach ($requestedItems as $row) {
            $menuId = (int) $row['menu_id'];
            $qty = (int) $row['quantity'];
            if ($qty <= 0) {
                continue;
            }
            $aggregatedQtyByMenuId[$menuId] = ($aggregatedQtyByMenuId[$menuId] ?? 0) + $qty;
        }

        if ($aggregatedQtyByMenuId === []) {
            $schedule = $this->scheduleValidationService->evaluate(
                tenants: [],
                maxOverallEtaMinutes: 0,
                rawOrderType: (string) ($context['order_type'] ?? OrderType::SelfOrder->value),
                rawTableNumber: $context['table_number'] ?? null,
                rawPickupMode: (string) ($context['pickup_mode'] ?? PickupMode::Asap->value),
                rawScheduledPickupAt: $context['scheduled_pickup_at'] ?? null,
            );

            return [
                'groups' => [],
                'item_count' => 0,
                'tenant_count' => 0,
                'subtotal_amount' => 0,
                'service_fee_amount' => 0,
                'total_amount' => 0,
                'max_estimated_prep_minutes' => 0,
                'total_active_queue_count' => 0,
                'eta_minutes_per_queue' => max(1, (int) config('eatsy.eta_minutes_per_active_order', 3)),
                'estimated_ready_at' => null,
                'order_type' => $schedule['order_type']->value,
                'table_number' => $schedule['table_number'],
                'pickup_mode' => $schedule['pickup_mode']->value,
                'scheduled_pickup_at' => $schedule['scheduled_pickup_at']?->toIso8601String(),
                'schedule' => [
                    'timezone' => $schedule['timezone'],
                    'open_time' => $schedule['open_time'],
                    'close_time' => $schedule['close_time'],
                    'min_lead_minutes' => $schedule['min_lead_minutes'],
                    'earliest_pickup_at' => $schedule['earliest_pickup_at']->toIso8601String(),
                    'is_valid' => $schedule['is_valid'],
                    'error_code' => $schedule['error_code'],
                    'error_message' => $schedule['error_message'],
                ],
                'warnings' => [],
            ];
        }

        $menus = Menu::query()
            ->with('tenant')
            ->whereIn('id', array_keys($aggregatedQtyByMenuId))
            ->get()
            ->keyBy('id');

        $groupsByTenantId = [];
        /** @var array<int, Tenant> $involvedTenants */
        $involvedTenants = [];
        $warnings = [];
        $totalItemCount = 0;
        $totalSubtotal = 0;
        $maxPrepMinutes = 0;

        foreach ($aggregatedQtyByMenuId as $menuId => $requestedQty) {
            /** @var Menu|null $menu */
            $menu = $menus->get($menuId);

            if ($menu === null || ! $menu->tenant->is_active) {
                $warnings[] = [
                    'menu_id' => $menuId,
                    'menu_name' => null,
                    'code' => 'MENU_NOT_FOUND',
                    'message' => 'Salah satu menu di keranjang sudah tidak tersedia.',
                ];

                continue;
            }

            if (! $menu->is_available) {
                $warnings[] = [
                    'menu_id' => $menu->id,
                    'menu_name' => $menu->name,
                    'code' => 'MENU_UNAVAILABLE',
                    'message' => "Menu {$menu->name} sedang dinonaktifkan oleh {$menu->tenant->name}.",
                    'available_stock' => 0,
                ];

                continue;
            }

            if (! $menu->tenant->is_open) {
                $warnings[] = [
                    'menu_id' => $menu->id,
                    'menu_name' => $menu->name,
                    'code' => 'TENANT_CLOSED',
                    'message' => "Stan {$menu->tenant->name} sedang tutup sementara.",
                    'available_stock' => $menu->stock,
                ];
            }

            if ($menu->stock < $requestedQty) {
                $warnings[] = [
                    'menu_id' => $menu->id,
                    'menu_name' => $menu->name,
                    'code' => 'INSUFFICIENT_STOCK',
                    'message' => $menu->stock === 0
                        ? "Stok {$menu->name} sudah habis."
                        : "Stok {$menu->name} tersisa {$menu->stock} {$menu->unit}.",
                    'available_stock' => $menu->stock,
                ];
            }

            $effectiveQty = min($requestedQty, $menu->stock);
            if ($effectiveQty <= 0) {
                continue;
            }

            $lineTotal = $menu->price * $effectiveQty;
            $tenant = $menu->tenant;
            $tenantId = $tenant->id;
            $involvedTenants[$tenantId] = $tenant;

            if (! isset($groupsByTenantId[$tenantId])) {
                $groupsByTenantId[$tenantId] = [
                    'tenant' => [
                        'id' => $tenant->id,
                        'name' => $tenant->name,
                        'slug' => $tenant->slug,
                        'initials' => $tenant->initials,
                        'badge_color' => $tenant->badge_color,
                        'is_open' => $tenant->is_open,
                        'open_time' => $tenant->open_time,
                        'close_time' => $tenant->close_time,
                    ],
                    'estimated_prep_minutes' => $menu->prep_time_minutes,
                    'item_count' => 0,
                    'subtotal_amount' => 0,
                    'items' => [],
                ];
            }

            $groupsByTenantId[$tenantId]['items'][] = [
                'menu_id' => $menu->id,
                'name' => $menu->name,
                'price' => $menu->price,
                'quantity' => $effectiveQty,
                'available_stock' => $menu->stock,
                'unit' => $menu->unit,
                'line_total' => $lineTotal,
                'image_url' => $menu->image_url,
                'prep_time_minutes' => $menu->prep_time_minutes,
            ];

            $groupsByTenantId[$tenantId]['item_count'] += $effectiveQty;
            $groupsByTenantId[$tenantId]['subtotal_amount'] += $lineTotal;
            $groupsByTenantId[$tenantId]['estimated_prep_minutes'] = max(
                $groupsByTenantId[$tenantId]['estimated_prep_minutes'],
                $menu->prep_time_minutes,
            );

            $totalItemCount += $effectiveQty;
            $totalSubtotal += $lineTotal;
        }

        $now = CarbonImmutable::now();
        $basePrepByTenantId = [];
        foreach ($groupsByTenantId as $tenantId => $group) {
            $basePrepByTenantId[$tenantId] = (int) $group['estimated_prep_minutes'];
        }

        $etaResult = $this->etaCalculatorService->calculateForTenants($basePrepByTenantId, $now);
        $maxPrepMinutes = $etaResult['max_estimated_prep_minutes'];

        $schedule = $this->scheduleValidationService->evaluate(
            tenants: array_values($involvedTenants),
            maxOverallEtaMinutes: $maxPrepMinutes,
            rawOrderType: (string) ($context['order_type'] ?? OrderType::SelfOrder->value),
            rawTableNumber: $context['table_number'] ?? null,
            rawPickupMode: (string) ($context['pickup_mode'] ?? PickupMode::Asap->value),
            rawScheduledPickupAt: $context['scheduled_pickup_at'] ?? null,
            now: $now,
        );

        $scheduledTarget = $schedule['pickup_mode'] === PickupMode::Scheduled && $schedule['scheduled_pickup_at'] !== null
            ? $schedule['scheduled_pickup_at']
            : null;

        foreach ($groupsByTenantId as $tenantId => $group) {
            $tenantEta = $etaResult['by_tenant'][$tenantId];
            $groupsByTenantId[$tenantId]['base_prep_minutes'] = $tenantEta['base_prep_minutes'];
            $groupsByTenantId[$tenantId]['active_queue_count'] = $tenantEta['active_queue_count'];
            $groupsByTenantId[$tenantId]['queue_delay_minutes'] = $tenantEta['queue_delay_minutes'];
            $groupsByTenantId[$tenantId]['estimated_prep_minutes'] = $tenantEta['estimated_prep_minutes'];
            $groupsByTenantId[$tenantId]['estimated_ready_at'] = ($scheduledTarget ?? $tenantEta['estimated_ready_at'])
                ->toIso8601String();
        }

        if (! $schedule['is_valid'] && $schedule['error_message'] !== null) {
            $warnings[] = [
                'menu_id' => 0,
                'menu_name' => null,
                'code' => $schedule['error_code'] ?? 'INVALID_SCHEDULE',
                'message' => $schedule['error_message'],
            ];
        }

        ksort($groupsByTenantId);
        $groups = array_values($groupsByTenantId);
        $serviceFee = $totalItemCount > 0 ? (int) config('eatsy.service_fee_amount', 1000) : 0;

        return [
            'groups' => $groups,
            'item_count' => $totalItemCount,
            'tenant_count' => count($groups),
            'subtotal_amount' => $totalSubtotal,
            'service_fee_amount' => $serviceFee,
            'total_amount' => $totalSubtotal + $serviceFee,
            'max_estimated_prep_minutes' => $maxPrepMinutes,
            'total_active_queue_count' => $etaResult['total_active_queue_count'],
            'eta_minutes_per_queue' => $etaResult['minutes_per_queue'],
            'estimated_ready_at' => ($scheduledTarget ?? $etaResult['overall_estimated_ready_at'])?->toIso8601String(),
            'order_type' => $schedule['order_type']->value,
            'table_number' => $schedule['table_number'],
            'pickup_mode' => $schedule['pickup_mode']->value,
            'scheduled_pickup_at' => $schedule['scheduled_pickup_at']?->toIso8601String(),
            'schedule' => [
                'timezone' => $schedule['timezone'],
                'open_time' => $schedule['open_time'],
                'close_time' => $schedule['close_time'],
                'min_lead_minutes' => $schedule['min_lead_minutes'],
                'earliest_pickup_at' => $schedule['earliest_pickup_at']->toIso8601String(),
                'is_valid' => $schedule['is_valid'],
                'error_code' => $schedule['error_code'],
                'error_message' => $schedule['error_message'],
            ],
            'warnings' => $warnings,
        ];
    }
}
