<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\OrderOverallStatus;
use App\Enums\OrderPaymentStatus;
use App\Enums\RefundStatus;
use App\Enums\SettlementStatus;
use App\Enums\TenantOrderStatus;
use App\Models\Order;
use App\Models\Refund;
use App\Models\Settlement;
use App\Models\Tenant;
use App\Models\TenantOrder;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Collection;

final class AdminOverviewService
{
    /**
     * Menghasilkan ringkasan operasional kantin untuk Panel Admin (PBI-14).
     *
     * @return array{
     *     metrics: array<string, int>,
     *     tenant_breakdown: list<array<string, mixed>>,
     *     recent_orders: Collection<int, Order>
     * }
     */
    public function getOverview(): array
    {
        $timezone = (string) config('eatsy.canteen_timezone', 'Asia/Jakarta');
        $appTimezone = (string) config('app.timezone', 'UTC');
        $nowLocal = CarbonImmutable::now($timezone);
        $startOfDay = $nowLocal->startOfDay()->setTimezone($appTimezone);
        $endOfDay = $nowLocal->endOfDay()->setTimezone($appTimezone);

        $paidStatuses = [
            OrderPaymentStatus::Paid->value,
            OrderPaymentStatus::PartiallyRefunded->value,
        ];

        $activeOrdersCount = Order::query()
            ->whereIn('overall_status', [
                OrderOverallStatus::PendingPayment->value,
                OrderOverallStatus::InProgress->value,
                OrderOverallStatus::Ready->value,
            ])
            ->count();

        $inProgressOrdersCount = Order::query()
            ->whereIn('overall_status', [
                OrderOverallStatus::InProgress->value,
                OrderOverallStatus::Ready->value,
            ])
            ->count();

        $todayOrdersCount = Order::query()
            ->whereBetween('created_at', [$startOfDay, $endOfDay])
            ->count();

        $todayPaidOrdersQuery = Order::query()
            ->whereBetween('created_at', [$startOfDay, $endOfDay])
            ->whereIn('payment_status', $paidStatuses);

        $todayPaidOrdersCount = (clone $todayPaidOrdersQuery)->count();
        $todayServiceFeeAmount = (int) (clone $todayPaidOrdersQuery)->sum('service_fee_amount');

        $todayPaidTenantOrders = TenantOrder::query()
            ->where('status', '!=', TenantOrderStatus::Cancelled->value)
            ->whereHas('order', function ($query) use ($startOfDay, $endOfDay, $paidStatuses): void {
                $query->whereBetween('created_at', [$startOfDay, $endOfDay])
                    ->whereIn('payment_status', $paidStatuses);
            })
            ->select(['tenant_id', 'subtotal_amount', 'commission_amount', 'net_tenant_amount'])
            ->get();

        // Hitung subtotal & GMV dari sub-order non-cancelled agar akurat saat terjadi refund parsial
        $todaySubtotalAmount = (int) $todayPaidTenantOrders->sum('subtotal_amount');
        $todayGmvAmount = $todaySubtotalAmount + $todayServiceFeeAmount;
        $todayCommissionAmount = (int) $todayPaidTenantOrders->sum('commission_amount');

        $tenants = Tenant::query()
            ->with('owner')
            ->withCount('menus')
            ->orderBy('id')
            ->get();

        $tenantStatsMap = $todayPaidTenantOrders
            ->groupBy('tenant_id')
            ->map(fn ($rows): array => [
                'today_orders_count' => $rows->count(),
                'today_gross_amount' => (int) $rows->sum('subtotal_amount'),
                'today_commission_amount' => (int) $rows->sum('commission_amount'),
                'today_net_amount' => (int) $rows->sum('net_tenant_amount'),
            ]);

        $tenantBreakdown = $tenants->map(function (Tenant $tenant) use ($tenantStatsMap): array {
            $stats = $tenantStatsMap->get($tenant->id, [
                'today_orders_count' => 0,
                'today_gross_amount' => 0,
                'today_commission_amount' => 0,
                'today_net_amount' => 0,
            ]);

            return [
                'id' => $tenant->id,
                'name' => $tenant->name,
                'slug' => $tenant->slug,
                'initials' => $tenant->initials,
                'badge_color' => $tenant->badge_color,
                'owner_name' => $tenant->owner?->name,
                'is_active' => $tenant->is_active,
                'is_open' => $tenant->is_open,
                'open_time' => $tenant->open_time,
                'close_time' => $tenant->close_time,
                'commission_rate_bps' => $tenant->commission_rate_bps,
                'current_balance' => $tenant->current_balance,
                'menus_count' => (int) ($tenant->menus_count ?? 0),
                'today_orders_count' => $stats['today_orders_count'],
                'today_gross_amount' => $stats['today_gross_amount'],
                'today_commission_amount' => $stats['today_commission_amount'],
                'today_net_amount' => $stats['today_net_amount'],
            ];
        })->values()->all();

        $recentOrders = Order::query()
            ->with(['user', 'latestPayment', 'tenantOrders.tenant', 'tenantOrders.items', 'tenantOrders.refund'])
            ->latest('created_at')
            ->limit(25)
            ->get();

        $pendingRefundsCount = Refund::query()
            ->whereIn('status', [RefundStatus::Requested->value, RefundStatus::Approved->value])
            ->count();

        $pendingSettlementsCount = Settlement::query()
            ->whereIn('status', [SettlementStatus::Pending->value, SettlementStatus::Processing->value])
            ->count();

        return [
            'metrics' => [
                'active_orders_count' => $activeOrdersCount,
                'in_progress_orders_count' => $inProgressOrdersCount,
                'today_orders_count' => $todayOrdersCount,
                'today_paid_orders_count' => $todayPaidOrdersCount,
                'today_gmv_amount' => $todayGmvAmount,
                'today_subtotal_amount' => $todaySubtotalAmount,
                'today_service_fee_amount' => $todayServiceFeeAmount,
                'today_commission_amount' => $todayCommissionAmount,
                'today_platform_revenue_amount' => $todayServiceFeeAmount + $todayCommissionAmount,
                'total_tenants_count' => $tenants->count(),
                'active_tenants_count' => $tenants->where('is_active', true)->count(),
                'open_tenants_count' => $tenants->where('is_active', true)->where('is_open', true)->count(),
                'total_escrow_balance' => (int) $tenants->sum('current_balance'),
                'pending_refunds_count' => $pendingRefundsCount,
                'pending_settlements_count' => $pendingSettlementsCount,
            ],
            'tenant_breakdown' => $tenantBreakdown,
            'recent_orders' => $recentOrders,
        ];
    }
}
