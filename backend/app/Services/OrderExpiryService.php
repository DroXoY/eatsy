<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\OrderOverallStatus;
use App\Enums\OrderPaymentStatus;
use App\Enums\PaymentStatus;
use App\Enums\StockMovementReason;
use App\Enums\TenantOrderStatus;
use App\Events\MenuStockUpdated;
use App\Events\OrderPaymentConfirmed;
use App\Models\Menu;
use App\Models\Order;
use App\Models\Payment;
use App\Models\StockMovement;
use App\Support\SafeBroadcast;
use Illuminate\Support\Facades\DB;

final class OrderExpiryService
{
    /**
     * Membatalkan pesanan yang belum dibayar (expired/failed) dan mengembalikan stok secara atomik.
     *
     * @param  array<string, mixed>|null  $rawPayload
     */
    public function expireOrFailOrder(
        int $orderId,
        PaymentStatus $targetStatus = PaymentStatus::Expired,
        ?array $rawPayload = null,
        bool $onlyIfPastDue = false,
    ): bool {
        if (! in_array($targetStatus, [PaymentStatus::Expired, PaymentStatus::Failed], true)) {
            return false;
        }

        return DB::transaction(function () use ($orderId, $targetStatus, $rawPayload, $onlyIfPastDue): bool {
            /** @var Order|null $order */
            $order = Order::query()
                ->whereKey($orderId)
                ->lockForUpdate()
                ->first();

            if ($order === null || $order->payment_status !== OrderPaymentStatus::Pending) {
                return false;
            }

            /** @var Payment|null $payment */
            $payment = $order->payments()
                ->latest('id')
                ->lockForUpdate()
                ->first();

            if ($payment === null || $payment->status !== PaymentStatus::Pending) {
                return false;
            }

            if ($onlyIfPastDue && $payment->expires_at->isFuture()) {
                return false;
            }

            $now = now();
            $cancelReason = $targetStatus === PaymentStatus::Expired
                ? 'Batas waktu pembayaran QRIS telah habis.'
                : 'Pembayaran QRIS gagal diproses.';

            $payment->status = $targetStatus;
            if ($rawPayload !== null) {
                $payment->raw_webhook_payload = $rawPayload;
            }
            $payment->save();

            $order->payment_status = $targetStatus === PaymentStatus::Expired
                ? OrderPaymentStatus::Expired
                : OrderPaymentStatus::Failed;
            $order->overall_status = OrderOverallStatus::Cancelled;
            $order->save();

            $tenantOrders = $order->tenantOrders()
                ->with('items')
                ->lockForUpdate()
                ->get();

            /** @var array<int, array<int, array{tenant_order_id: int, quantity: int}>> $restoreByMenuId */
            $restoreByMenuId = [];

            foreach ($tenantOrders as $tenantOrder) {
                if ($tenantOrder->status === TenantOrderStatus::Cancelled) {
                    continue;
                }

                $tenantOrder->status = TenantOrderStatus::Cancelled;
                $tenantOrder->cancelled_at = $now;
                $tenantOrder->cancel_reason = $cancelReason;
                $tenantOrder->save();

                foreach ($tenantOrder->items as $item) {
                    $restoreByMenuId[$item->menu_id][] = [
                        'tenant_order_id' => $tenantOrder->id,
                        'quantity' => $item->quantity,
                    ];
                }
            }

            $stockEvents = [];

            if ($restoreByMenuId !== []) {
                $menuIds = array_keys($restoreByMenuId);
                sort($menuIds);

                $lockedMenus = Menu::query()
                    ->with('tenant')
                    ->whereIn('id', $menuIds)
                    ->orderBy('id')
                    ->lockForUpdate()
                    ->get()
                    ->keyBy('id');

                $movementReason = $targetStatus === PaymentStatus::Expired
                    ? StockMovementReason::OrderExpired
                    : StockMovementReason::OrderCancelled;

                foreach ($menuIds as $menuId) {
                    /** @var Menu|null $menu */
                    $menu = $lockedMenus->get($menuId);
                    if ($menu === null) {
                        continue;
                    }

                    foreach ($restoreByMenuId[$menuId] as $entry) {
                        $stockBefore = $menu->stock;
                        $stockAfter = $stockBefore + $entry['quantity'];
                        $menu->stock = $stockAfter;
                        $menu->save();

                        StockMovement::query()->create([
                            'menu_id' => $menu->id,
                            'tenant_order_id' => $entry['tenant_order_id'],
                            'actor_user_id' => null,
                            'change_qty' => $entry['quantity'],
                            'stock_before' => $stockBefore,
                            'stock_after' => $stockAfter,
                            'reason' => $movementReason,
                            'created_at' => $now,
                        ]);
                    }

                    $stockEvents[] = new MenuStockUpdated(
                        menuId: $menu->id,
                        tenantId: $menu->tenant_id,
                        stock: $menu->stock,
                        isAvailable: $menu->is_available,
                        tenantIsOpen: (bool) $menu->tenant?->is_open,
                        reason: $movementReason->value,
                    );
                }
            }

            $orderEvent = new OrderPaymentConfirmed(
                orderId: $order->id,
                orderCode: $order->order_code,
                paymentStatus: $order->payment_status->value,
                overallStatus: $order->overall_status->value,
                paidAt: null,
            );

            DB::afterCommit(function () use ($stockEvents, $orderEvent): void {
                foreach ($stockEvents as $event) {
                    SafeBroadcast::dispatch($event);
                }
                SafeBroadcast::dispatch($orderEvent);
            });

            return true;
        });
    }

    /**
     * Memindai dan mengembalikan stok semua pesanan pending yang telah melewati expires_at.
     */
    public function expireAllOverdueOrders(): int
    {
        $overdueOrderIds = Payment::query()
            ->where('status', PaymentStatus::Pending)
            ->where('expires_at', '<=', now())
            ->pluck('order_id')
            ->unique()
            ->all();

        $expiredCount = 0;

        foreach ($overdueOrderIds as $orderId) {
            if ($this->expireOrFailOrder((int) $orderId, PaymentStatus::Expired, null, true)) {
                $expiredCount++;
            }
        }

        return $expiredCount;
    }
}
