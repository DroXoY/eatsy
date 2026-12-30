<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\LedgerEntryType;
use App\Enums\OrderOverallStatus;
use App\Enums\OrderPaymentStatus;
use App\Enums\RefundStatus;
use App\Enums\StockMovementReason;
use App\Enums\TenantOrderStatus;
use App\Events\MenuStockUpdated;
use App\Events\OrderActivityLogged;
use App\Events\RefundStatusUpdated;
use App\Events\TenantOrderCancelled;
use App\Exceptions\DomainException;
use App\Models\Menu;
use App\Models\Order;
use App\Models\Refund;
use App\Models\StockMovement;
use App\Models\Tenant;
use App\Models\TenantOrder;
use App\Models\TenantWalletLedger;
use App\Models\User;
use App\Support\SafeBroadcast;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

final class RefundService
{
    /**
     * Mahasiswa mengajukan pembatalan / refund parsial per stan (hanya saat status masih 'received').
     */
    public function requestByStudent(User $student, TenantOrder $tenantOrder, string $reason): Refund
    {
        $cleanReason = trim($reason);

        return DB::transaction(function () use ($student, $tenantOrder, $cleanReason): Refund {
            /** @var TenantOrder $lockedSub */
            $lockedSub = TenantOrder::query()
                ->with(['order', 'tenant'])
                ->whereKey($tenantOrder->id)
                ->lockForUpdate()
                ->firstOrFail();

            /** @var Order $order */
            $order = Order::query()
                ->whereKey($lockedSub->order_id)
                ->lockForUpdate()
                ->firstOrFail();

            if (! in_array($order->payment_status, [OrderPaymentStatus::Paid, OrderPaymentStatus::PartiallyRefunded], true)) {
                throw new DomainException(
                    'Pengajuan pembatalan hanya tersedia untuk pesanan yang sudah dibayar.',
                    422,
                    'ORDER_NOT_PAID',
                );
            }

            if ($lockedSub->status !== TenantOrderStatus::Received) {
                throw new DomainException(
                    "Pembatalan hanya dapat diajukan saat pesanan masih berstatus Diterima (status saat ini: {$lockedSub->status->label()}).",
                    422,
                    'REFUND_NOT_ELIGIBLE',
                );
            }

            /** @var Refund|null $existing */
            $existing = Refund::query()
                ->where('tenant_order_id', $lockedSub->id)
                ->lockForUpdate()
                ->first();

            if ($existing !== null) {
                throw new DomainException(
                    "Pengajuan pembatalan untuk pesanan {$lockedSub->pickup_code} sudah tercatat dengan status {$existing->status->label()}.",
                    409,
                    'REFUND_ALREADY_EXISTS',
                );
            }

            $now = CarbonImmutable::now();

            $refund = Refund::query()->create([
                'order_id' => $order->id,
                'tenant_order_id' => $lockedSub->id,
                'requested_by_user_id' => $student->id,
                'approved_by_user_id' => null,
                'amount' => $lockedSub->subtotal_amount,
                'reason' => $cleanReason,
                'status' => RefundStatus::Requested,
            ]);

            $refundEvent = $this->makeRefundEvent($refund, $order, $lockedSub, $now);
            $adminEvent = new OrderActivityLogged(
                activityType: 'refund_requested',
                orderCode: $order->order_code,
                tenantName: $lockedSub->tenant->name,
                status: $refund->status->value,
                totalAmount: $refund->amount,
                timestamp: $now->toIso8601String(),
            );

            DB::afterCommit(function () use ($refundEvent, $adminEvent): void {
                SafeBroadcast::dispatch($refundEvent);
                SafeBroadcast::dispatch($adminEvent);
            });

            return $refund->load(['order.user', 'tenantOrder.tenant', 'tenantOrder.items', 'requester', 'approver']);
        });
    }

    /**
     * Tenant membatalkan sub-order stannya sendiri (mis. bahan habis mendadak sebelum picked_up).
     * Otomatis restock, membuat/menyetujui refund (approved), debit ledger refund_debit, dan sinkronisasi order.
     */
    public function cancelByTenant(User $tenantOwner, TenantOrder $tenantOrder, string $reason): TenantOrder
    {
        $cleanReason = trim($reason);

        return DB::transaction(function () use ($tenantOwner, $tenantOrder, $cleanReason): TenantOrder {
            /** @var TenantOrder $lockedSub */
            $lockedSub = TenantOrder::query()
                ->with(['tenant', 'items'])
                ->whereKey($tenantOrder->id)
                ->lockForUpdate()
                ->firstOrFail();

            if (! in_array($lockedSub->status, [
                TenantOrderStatus::Received,
                TenantOrderStatus::Cooking,
                TenantOrderStatus::Ready,
            ], true)) {
                throw new DomainException(
                    "Pesanan berstatus {$lockedSub->status->label()} tidak dapat dibatalkan oleh stan.",
                    422,
                    'ORDER_CANNOT_BE_CANCELLED',
                );
            }

            /** @var Order $order */
            $order = Order::query()
                ->whereKey($lockedSub->order_id)
                ->lockForUpdate()
                ->firstOrFail();

            if (! in_array($order->payment_status, [OrderPaymentStatus::Paid, OrderPaymentStatus::PartiallyRefunded], true)) {
                throw new DomainException(
                    'Hanya pesanan yang sudah lunas yang dapat dibatalkan dengan refund.',
                    422,
                    'ORDER_NOT_PAID',
                );
            }

            $now = CarbonImmutable::now();

            /** @var Refund|null $refund */
            $refund = Refund::query()
                ->where('tenant_order_id', $lockedSub->id)
                ->lockForUpdate()
                ->first();

            if ($refund === null) {
                $refund = Refund::query()->create([
                    'order_id' => $order->id,
                    'tenant_order_id' => $lockedSub->id,
                    'requested_by_user_id' => $tenantOwner->id,
                    'approved_by_user_id' => $tenantOwner->id,
                    'amount' => $lockedSub->subtotal_amount,
                    'reason' => $cleanReason,
                    'status' => RefundStatus::Approved,
                ]);
            } elseif (in_array($refund->status, [RefundStatus::Requested, RefundStatus::Rejected], true)) {
                $refund->status = RefundStatus::Approved;
                $refund->approved_by_user_id = $tenantOwner->id;
                $refund->reason = $cleanReason;
                $refund->save();
            } else {
                throw new DomainException(
                    "Refund untuk pesanan {$lockedSub->pickup_code} sudah diproses sebelumnya.",
                    409,
                    'REFUND_ALREADY_EXISTS',
                );
            }

            $stockEvents = $this->executeSubOrderCancellationAndDebit(
                lockedSub: $lockedSub,
                lockedOrder: $order,
                refund: $refund,
                actor: $tenantOwner,
                reason: $cleanReason,
                now: $now,
            );

            $cancelEvent = $this->makeCancelEvent($lockedSub, $order, $cleanReason, $now);
            $refundEvent = $this->makeRefundEvent($refund, $order, $lockedSub, $now);
            $adminEvent = new OrderActivityLogged(
                activityType: 'tenant_order_cancelled',
                orderCode: $order->order_code,
                tenantName: $lockedSub->tenant->name,
                status: TenantOrderStatus::Cancelled->value,
                totalAmount: $refund->amount,
                timestamp: $now->toIso8601String(),
            );

            DB::afterCommit(function () use ($stockEvents, $cancelEvent, $refundEvent, $adminEvent): void {
                foreach ($stockEvents as $event) {
                    SafeBroadcast::dispatch($event);
                }
                SafeBroadcast::dispatch($cancelEvent);
                SafeBroadcast::dispatch($refundEvent);
                SafeBroadcast::dispatch($adminEvent);
            });

            return $lockedSub->refresh()->load(['order.user', 'tenant', 'items', 'refund.requester', 'refund.approver']);
        });
    }

    /**
     * Daftar pengajuan & riwayat refund untuk Panel Admin (PBI-18).
     *
     * @return Collection<int, Refund>
     */
    public function listForAdmin(?string $status = null): Collection
    {
        $query = Refund::query()
            ->with([
                'order.user',
                'tenantOrder.tenant',
                'tenantOrder.items',
                'requester',
                'approver',
            ])
            ->orderByRaw("CASE status WHEN 'requested' THEN 1 WHEN 'approved' THEN 2 WHEN 'processed' THEN 3 ELSE 4 END")
            ->latest('id');

        if ($status !== null && trim($status) !== '') {
            $parsed = RefundStatus::tryFrom(trim($status));
            if ($parsed !== null) {
                $query->where('status', $parsed->value);
            }
        }

        return $query->limit(100)->get();
    }

    /**
     * Admin menyetujui, menolak, atau menandai refund telah selesai dikembalikan (processed).
     */
    public function updateByAdmin(User $admin, Refund $refund, RefundStatus $targetStatus): Refund
    {
        return DB::transaction(function () use ($admin, $refund, $targetStatus): Refund {
            /** @var Refund $lockedRefund */
            $lockedRefund = Refund::query()
                ->whereKey($refund->id)
                ->lockForUpdate()
                ->firstOrFail();

            // Idempotent guard saat admin mengirim ulang status processed pada refund yang sudah processed
            if ($lockedRefund->status === RefundStatus::Processed && $targetStatus === RefundStatus::Processed) {
                return $lockedRefund->load([
                    'order.user',
                    'tenantOrder.tenant',
                    'tenantOrder.items',
                    'requester',
                    'approver',
                ]);
            }

            if (! $lockedRefund->status->canTransitionTo($targetStatus)) {
                throw new DomainException(
                    "Status refund tidak dapat diubah dari {$lockedRefund->status->label()} ke {$targetStatus->label()}.",
                    409,
                    'INVALID_REFUND_TRANSITION',
                );
            }

            /** @var TenantOrder $lockedSub */
            $lockedSub = TenantOrder::query()
                ->with(['tenant', 'items'])
                ->whereKey($lockedRefund->tenant_order_id)
                ->lockForUpdate()
                ->firstOrFail();

            /** @var Order $order */
            $order = Order::query()
                ->whereKey($lockedRefund->order_id)
                ->lockForUpdate()
                ->firstOrFail();

            $now = CarbonImmutable::now();
            $stockEvents = [];
            $cancelEvent = null;

            if ($targetStatus === RefundStatus::Approved) {
                if ($lockedSub->status === TenantOrderStatus::PickedUp) {
                    throw new DomainException(
                        'Pengajuan tidak dapat disetujui karena pesanan sudah diambil oleh mahasiswa.',
                        409,
                        'ORDER_ALREADY_PICKED_UP',
                    );
                }

                $lockedRefund->status = RefundStatus::Approved;
                $lockedRefund->approved_by_user_id = $admin->id;
                $lockedRefund->save();

                $wasCancelled = $lockedSub->status === TenantOrderStatus::Cancelled;

                $stockEvents = $this->executeSubOrderCancellationAndDebit(
                    lockedSub: $lockedSub,
                    lockedOrder: $order,
                    refund: $lockedRefund,
                    actor: $admin,
                    reason: $lockedRefund->reason,
                    now: $now,
                );

                if (! $wasCancelled) {
                    $cancelEvent = $this->makeCancelEvent($lockedSub, $order, $lockedRefund->reason, $now);
                }
            } elseif ($targetStatus === RefundStatus::Rejected) {
                $lockedRefund->status = RefundStatus::Rejected;
                $lockedRefund->approved_by_user_id = $admin->id;
                $lockedRefund->save();
            } elseif ($targetStatus === RefundStatus::Processed) {
                // Pastikan sub-order & debit ledger sudah dieksekusi (idempoten, tidak akan double-debit)
                $this->ensureRefundDebitRecorded($lockedSub, $lockedRefund, $now);

                $lockedRefund->status = RefundStatus::Processed;
                $lockedRefund->approved_by_user_id ??= $admin->id;
                $lockedRefund->processed_at = $now;
                $lockedRefund->save();
            }

            $refundEvent = $this->makeRefundEvent($lockedRefund, $order, $lockedSub, $now);
            $adminEvent = new OrderActivityLogged(
                activityType: 'refund_updated',
                orderCode: $order->order_code,
                tenantName: $lockedSub->tenant->name,
                status: $lockedRefund->status->value,
                totalAmount: $lockedRefund->amount,
                timestamp: $now->toIso8601String(),
            );

            DB::afterCommit(function () use ($stockEvents, $cancelEvent, $refundEvent, $adminEvent): void {
                foreach ($stockEvents as $event) {
                    SafeBroadcast::dispatch($event);
                }
                if ($cancelEvent !== null) {
                    SafeBroadcast::dispatch($cancelEvent);
                }
                SafeBroadcast::dispatch($refundEvent);
                SafeBroadcast::dispatch($adminEvent);
            });

            return $lockedRefund->refresh()->load([
                'order.user',
                'tenantOrder.tenant',
                'tenantOrder.items',
                'requester',
                'approver',
            ]);
        });
    }

    /**
     * Membatalkan 1 sub-order stan secara atomik & idempoten:
     * - Ubah status sub-order menjadi cancelled (tidak menyentuh stan lain)
     * - Kembalikan stok + catat stock_movements (order_cancelled)
     * - Catat refund_debit di tenant_wallet_ledgers & update current_balance (idempoten)
     * - Sinkronkan orders.payment_status & orders.overall_status
     *
     * @return list<MenuStockUpdated>
     */
    private function executeSubOrderCancellationAndDebit(
        TenantOrder $lockedSub,
        Order $lockedOrder,
        Refund $refund,
        User $actor,
        string $reason,
        CarbonImmutable $now,
    ): array {
        $stockEvents = [];

        if ($lockedSub->status !== TenantOrderStatus::Cancelled) {
            $lockedSub->status = TenantOrderStatus::Cancelled;
            $lockedSub->cancelled_at = $now;
            $lockedSub->cancel_reason = $reason;
            $lockedSub->save();

            // Restock semua menu pada sub-order ini dengan lock terurut (cegah deadlock)
            $restoreByMenuId = [];
            foreach ($lockedSub->items as $item) {
                $restoreByMenuId[$item->menu_id] = ($restoreByMenuId[$item->menu_id] ?? 0) + $item->quantity;
            }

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

                foreach ($menuIds as $menuId) {
                    /** @var Menu|null $menu */
                    $menu = $lockedMenus->get($menuId);
                    if ($menu === null) {
                        continue;
                    }

                    $qty = $restoreByMenuId[$menuId];
                    $stockBefore = $menu->stock;
                    $stockAfter = $stockBefore + $qty;
                    $menu->stock = $stockAfter;
                    $menu->save();

                    StockMovement::query()->create([
                        'menu_id' => $menu->id,
                        'tenant_order_id' => $lockedSub->id,
                        'actor_user_id' => $actor->id,
                        'change_qty' => $qty,
                        'stock_before' => $stockBefore,
                        'stock_after' => $stockAfter,
                        'reason' => StockMovementReason::OrderCancelled,
                        'created_at' => $now,
                    ]);

                    $stockEvents[] = new MenuStockUpdated(
                        menuId: $menu->id,
                        tenantId: $menu->tenant_id,
                        stock: $stockAfter,
                        isAvailable: $menu->is_available,
                        tenantIsOpen: (bool) $menu->tenant?->is_open,
                        reason: StockMovementReason::OrderCancelled->value,
                    );
                }
            }
        }

        // Debit saldo tenant secara idempoten (tidak akan double-debit)
        $this->ensureRefundDebitRecorded($lockedSub, $refund, $now);

        // Sinkronkan payment_status & overall_status pada master order
        $allStatuses = $lockedOrder->tenantOrders()
            ->pluck('status')
            ->all();

        $nonCancelled = array_values(array_filter(
            $allStatuses,
            fn (TenantOrderStatus $status): bool => $status !== TenantOrderStatus::Cancelled,
        ));

        $lockedOrder->payment_status = $nonCancelled === []
            ? OrderPaymentStatus::Refunded
            : OrderPaymentStatus::PartiallyRefunded;

        $lockedOrder->overall_status = $this->computeOverallStatus($nonCancelled);
        $lockedOrder->save();

        return $stockEvents;
    }

    /**
     * Mencatat jurnal refund_debit secara idempoten sebesar net_tenant_amount agar saldo tenant bersih kembali.
     */
    private function ensureRefundDebitRecorded(TenantOrder $lockedSub, Refund $refund, CarbonImmutable $now): void
    {
        $alreadyDebited = TenantWalletLedger::query()
            ->where('tenant_order_id', $lockedSub->id)
            ->where('entry_type', LedgerEntryType::RefundDebit)
            ->exists();

        if ($alreadyDebited) {
            return;
        }

        // Hanya debit jika sub-order sebelumnya memang pernah dikreditkan saat split payment
        $wasCredited = TenantWalletLedger::query()
            ->where('tenant_order_id', $lockedSub->id)
            ->where('entry_type', LedgerEntryType::EscrowCredit)
            ->exists();

        if (! $wasCredited) {
            return;
        }

        /** @var Tenant $tenant */
        $tenant = Tenant::query()
            ->whereKey($lockedSub->tenant_id)
            ->lockForUpdate()
            ->firstOrFail();

        $debitAmount = $lockedSub->net_tenant_amount;
        $balanceAfter = $tenant->current_balance - $debitAmount;

        TenantWalletLedger::query()->create([
            'tenant_id' => $tenant->id,
            'tenant_order_id' => $lockedSub->id,
            'refund_id' => $refund->id,
            'entry_type' => LedgerEntryType::RefundDebit,
            'amount' => -$debitAmount,
            'balance_after' => $balanceAfter,
            'description' => "Pembatalan & refund parsial {$lockedSub->pickup_code}",
            'created_at' => $now,
        ]);

        $tenant->current_balance = $balanceAfter;
        $tenant->save();
    }

    /**
     * @param  list<TenantOrderStatus>  $nonCancelled
     */
    private function computeOverallStatus(array $nonCancelled): OrderOverallStatus
    {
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

    private function makeCancelEvent(
        TenantOrder $subOrder,
        Order $order,
        string $reason,
        CarbonImmutable $now,
    ): TenantOrderCancelled {
        return new TenantOrderCancelled(
            orderId: $order->id,
            orderCode: $order->order_code,
            tenantOrderId: $subOrder->id,
            tenantId: $subOrder->tenant_id,
            tenantName: $subOrder->tenant->name,
            pickupCode: $subOrder->pickup_code,
            cancelReason: $reason,
            overallStatus: $order->overall_status->value,
            paymentStatus: $order->payment_status->value,
            cancelledAt: $now->toIso8601String(),
        );
    }

    private function makeRefundEvent(
        Refund $refund,
        Order $order,
        TenantOrder $subOrder,
        CarbonImmutable $now,
    ): RefundStatusUpdated {
        return new RefundStatusUpdated(
            refundId: $refund->id,
            orderId: $order->id,
            orderCode: $order->order_code,
            tenantOrderId: $subOrder->id,
            tenantId: $subOrder->tenant_id,
            tenantName: $subOrder->tenant->name,
            pickupCode: $subOrder->pickup_code,
            amount: $refund->amount,
            status: $refund->status->value,
            statusLabel: $refund->status->label(),
            reason: $refund->reason,
            paymentStatus: $order->payment_status->value,
            overallStatus: $order->overall_status->value,
            updatedAt: $now->toIso8601String(),
        );
    }
}
