<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\OrderOverallStatus;
use App\Enums\TenantOrderStatus;
use App\Events\OrderActivityLogged;
use App\Events\TenantOrderStatusUpdated;
use App\Exceptions\DomainException;
use App\Models\Order;
use App\Models\Tenant;
use App\Models\TenantOrder;
use App\Notifications\OrderReadyNotification;
use App\Support\SafeBroadcast;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

final class KdsOrderService
{
    /**
     * Mengambil daftar antrean KDS aktif dan riwayat hari ini untuk satu stan.
     *
     * @return array{
     *     tenant: Tenant,
     *     active_orders: Collection<int, TenantOrder>,
     *     completed_today: Collection<int, TenantOrder>,
     *     counts: array{received: int, cooking: int, ready: int, picked_up_today: int}
     * }
     */
    public function listForTenant(Tenant $tenant): array
    {
        $tenant->refresh();

        $activeStatuses = [
            TenantOrderStatus::Received->value,
            TenantOrderStatus::Cooking->value,
            TenantOrderStatus::Ready->value,
        ];

        $activeOrders = TenantOrder::query()
            ->with(['order.user', 'tenant', 'items', 'refund'])
            ->where('tenant_id', $tenant->id)
            ->whereIn('status', $activeStatuses)
            ->orderByRaw("CASE status WHEN 'received' THEN 1 WHEN 'cooking' THEN 2 WHEN 'ready' THEN 3 ELSE 4 END")
            ->orderBy('received_at')
            ->orderBy('id')
            ->get();

        $timezone = (string) config('eatsy.canteen_timezone', 'Asia/Jakarta');
        $appTimezone = (string) config('app.timezone', 'UTC');
        $nowLocal = CarbonImmutable::now($timezone);
        $startOfDay = $nowLocal->startOfDay()->setTimezone($appTimezone);
        $endOfDay = $nowLocal->endOfDay()->setTimezone($appTimezone);

        $completedToday = TenantOrder::query()
            ->with(['order.user', 'tenant', 'items', 'refund'])
            ->where('tenant_id', $tenant->id)
            ->whereIn('status', [TenantOrderStatus::PickedUp->value, TenantOrderStatus::Cancelled->value])
            ->whereBetween('updated_at', [$startOfDay, $endOfDay])
            ->latest('updated_at')
            ->limit(30)
            ->get();

        return [
            'tenant' => $tenant,
            'active_orders' => $activeOrders,
            'completed_today' => $completedToday,
            'counts' => [
                'received' => $activeOrders->where('status', TenantOrderStatus::Received)->count(),
                'cooking' => $activeOrders->where('status', TenantOrderStatus::Cooking)->count(),
                'ready' => $activeOrders->where('status', TenantOrderStatus::Ready)->count(),
                'picked_up_today' => $completedToday->where('status', TenantOrderStatus::PickedUp)->count(),
            ],
        ];
    }

    public function transitionStatus(TenantOrder $tenantOrder, TenantOrderStatus $targetStatus): TenantOrder
    {
        if ($targetStatus === TenantOrderStatus::PickedUp) {
            throw new DomainException(
                'Verifikasi kode pengambilan wajib dilakukan untuk menandai pesanan sudah diambil.',
                422,
                'PICKUP_VERIFICATION_REQUIRED',
            );
        }

        return DB::transaction(function () use ($tenantOrder, $targetStatus): TenantOrder {
            /** @var TenantOrder $locked */
            $locked = TenantOrder::query()
                ->with(['order.user', 'tenant'])
                ->whereKey($tenantOrder->id)
                ->lockForUpdate()
                ->firstOrFail();

            if (! $locked->status->canTransitionTo($targetStatus)) {
                throw new DomainException(
                    "Status pesanan tidak dapat diubah dari {$locked->status->label()} ke {$targetStatus->label()}.",
                    409,
                    'INVALID_STATUS_TRANSITION',
                );
            }

            return $this->applyStatusTransition($locked, $targetStatus);
        });
    }

    /**
     * Memverifikasi kode pengambilan mahasiswa sebelum menandai sub-order sebagai picked_up (PBI-13).
     */
    public function verifyPickup(TenantOrder $tenantOrder, string $pickupCode): TenantOrder
    {
        return DB::transaction(function () use ($tenantOrder, $pickupCode): TenantOrder {
            /** @var TenantOrder $locked */
            $locked = TenantOrder::query()
                ->with(['order.user', 'tenant'])
                ->whereKey($tenantOrder->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->status !== TenantOrderStatus::Ready) {
                throw new DomainException(
                    "Pesanan belum siap diambil (status saat ini: {$locked->status->label()}).",
                    422,
                    'ORDER_NOT_READY',
                );
            }

            $normalizedInput = strtoupper(trim($pickupCode));
            $normalizedExpected = strtoupper(trim($locked->pickup_code));

            if ($normalizedInput === '' || ! hash_equals($normalizedExpected, $normalizedInput)) {
                throw new DomainException(
                    'Kode pengambilan tidak cocok. Periksa kembali kode pada ponsel mahasiswa.',
                    422,
                    'INVALID_PICKUP_CODE',
                );
            }

            return $this->applyStatusTransition($locked, TenantOrderStatus::PickedUp);
        });
    }

    private function applyStatusTransition(TenantOrder $locked, TenantOrderStatus $targetStatus): TenantOrder
    {
        $now = now();
        $locked->status = $targetStatus;

        match ($targetStatus) {
            TenantOrderStatus::Cooking => $locked->cooking_at = $now,
            TenantOrderStatus::Ready => $locked->ready_at = $now,
            TenantOrderStatus::PickedUp => $locked->picked_up_at = $now,
            default => null,
        };

        $locked->save();

        /** @var Order $order */
        $order = Order::query()
            ->with('user')
            ->whereKey($locked->order_id)
            ->lockForUpdate()
            ->firstOrFail();

        $newOverallStatus = $this->computeOverallStatus($order);
        if ($order->overall_status !== $newOverallStatus) {
            $order->overall_status = $newOverallStatus;
            $order->save();
        }

        // PBI-11: Catat notifikasi in-app saat pesanan berubah menjadi "Siap diambil"
        if ($targetStatus === TenantOrderStatus::Ready && $order->user !== null) {
            $order->user->notify(new OrderReadyNotification(
                order: $order,
                tenantOrder: $locked,
                tenantName: $locked->tenant->name,
            ));
        }

        $statusEvent = new TenantOrderStatusUpdated(
            orderId: $order->id,
            orderCode: $order->order_code,
            tenantOrderId: $locked->id,
            tenantId: $locked->tenant_id,
            tenantName: $locked->tenant->name,
            pickupCode: $locked->pickup_code,
            status: $locked->status->value,
            statusLabel: $locked->status->label(),
            overallStatus: $order->overall_status->value,
            updatedAt: $now->toIso8601String(),
        );

        $adminEvent = new OrderActivityLogged(
            activityType: 'tenant_order_status_updated',
            orderCode: $order->order_code,
            tenantName: $locked->tenant->name,
            status: $locked->status->value,
            totalAmount: $order->total_amount,
            timestamp: $now->toIso8601String(),
        );

        DB::afterCommit(function () use ($statusEvent, $adminEvent): void {
            SafeBroadcast::dispatch($statusEvent);
            SafeBroadcast::dispatch($adminEvent);
        });

        return $locked->refresh()->load(['order.user', 'tenant', 'items', 'refund']);
    }

    private function computeOverallStatus(Order $order): OrderOverallStatus
    {
        $statuses = $order->tenantOrders()
            ->pluck('status')
            ->all();

        $nonCancelled = array_values(array_filter(
            $statuses,
            fn (TenantOrderStatus $status): bool => $status !== TenantOrderStatus::Cancelled,
        ));

        if ($nonCancelled === []) {
            return OrderOverallStatus::Cancelled;
        }

        $allPending = collect($nonCancelled)->every(
            fn (TenantOrderStatus $s): bool => $s === TenantOrderStatus::PendingPayment,
        );
        if ($allPending) {
            return OrderOverallStatus::PendingPayment;
        }

        $allPickedUp = collect($nonCancelled)->every(
            fn (TenantOrderStatus $s): bool => $s === TenantOrderStatus::PickedUp,
        );
        if ($allPickedUp) {
            return OrderOverallStatus::Completed;
        }

        $allReadyOrPickedUp = collect($nonCancelled)->every(
            fn (TenantOrderStatus $s): bool => in_array($s, [TenantOrderStatus::Ready, TenantOrderStatus::PickedUp], true),
        );
        if ($allReadyOrPickedUp) {
            return OrderOverallStatus::Ready;
        }

        return OrderOverallStatus::InProgress;
    }
}
