<?php

declare(strict_types=1);

namespace App\Services;

use App\Contracts\PaymentGatewayInterface;
use App\Enums\OrderOverallStatus;
use App\Enums\OrderPaymentStatus;
use App\Enums\PaymentStatus;
use App\Enums\PickupMode;
use App\Enums\StockMovementReason;
use App\Enums\TenantOrderStatus;
use App\Events\MenuStockUpdated;
use App\Events\OrderActivityLogged;
use App\Exceptions\DomainException;
use App\Jobs\ExpireUnpaidOrderJob;
use App\Models\Menu;
use App\Models\Order;
use App\Models\Payment;
use App\Models\StockMovement;
use App\Models\Tenant;
use App\Models\TenantOrder;
use App\Models\TenantOrderItem;
use App\Models\User;
use App\Support\SafeBroadcast;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

final class CheckoutService
{
    public function __construct(
        private readonly PaymentGatewayInterface $paymentGateway,
        private readonly ScheduleValidationService $scheduleValidationService,
        private readonly EtaCalculatorService $etaCalculatorService,
    ) {}

    /**
     * @param  array<int, array{menu_id: int, quantity: int, notes?: string|null}>  $items
     * @param  array{
     *     order_type: string,
     *     table_number?: string|null,
     *     pickup_mode: string,
     *     scheduled_pickup_at?: string|null
     * }  $meta
     * @return array{order: Order, created: bool}
     */
    public function checkout(User $student, array $items, array $meta, string $idempotencyKey): array
    {
        $cleanKey = trim($idempotencyKey);
        if ($cleanKey === '' || strlen($cleanKey) > 64) {
            throw new DomainException(
                'Header Idempotency-Key wajib diisi (maksimal 64 karakter).',
                422,
                'INVALID_IDEMPOTENCY_KEY',
            );
        }

        // Agregasi item per menu_id agar penguncian deterministik
        $aggregated = [];
        foreach ($items as $row) {
            $menuId = (int) $row['menu_id'];
            $qty = (int) $row['quantity'];
            $note = isset($row['notes']) && trim((string) $row['notes']) !== ''
                ? trim((string) $row['notes'])
                : null;

            if (! isset($aggregated[$menuId])) {
                $aggregated[$menuId] = ['quantity' => 0, 'notes' => $note];
            }
            $aggregated[$menuId]['quantity'] += $qty;
            if ($note !== null && $aggregated[$menuId]['notes'] === null) {
                $aggregated[$menuId]['notes'] = $note;
            }
        }

        if ($aggregated === []) {
            throw new DomainException('Keranjang belanja tidak boleh kosong.', 422, 'EMPTY_CART');
        }

        return DB::transaction(function () use ($student, $aggregated, $meta, $cleanKey): array {
            /** @var Order|null $existingOrder */
            $existingOrder = Order::query()
                ->where('idempotency_key', $cleanKey)
                ->lockForUpdate()
                ->first();

            if ($existingOrder !== null) {
                if ($existingOrder->user_id !== $student->id) {
                    throw new DomainException(
                        'Idempotency-Key sudah digunakan oleh transaksi lain.',
                        409,
                        'IDEMPOTENCY_CONFLICT',
                    );
                }

                return [
                    'order' => $existingOrder->load(['latestPayment', 'tenantOrders.tenant', 'tenantOrders.items']),
                    'created' => false,
                ];
            }

            $menuIds = array_keys($aggregated);
            sort($menuIds);

            $lockedMenus = Menu::query()
                ->with('tenant')
                ->whereIn('id', $menuIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            /** @var array<int, array{tenant: Tenant, items: list<array{menu: Menu, quantity: int, notes: ?string, line_total: int}>, subtotal: int, max_prep: int}> $groupedByTenant */
            $groupedByTenant = [];

            foreach ($menuIds as $menuId) {
                $requestedQty = $aggregated[$menuId]['quantity'];
                $notes = $aggregated[$menuId]['notes'];

                /** @var Menu|null $menu */
                $menu = $lockedMenus->get($menuId);

                if ($menu === null || ! $menu->tenant->is_active) {
                    throw new DomainException(
                        'Salah satu menu di keranjang sudah tidak tersedia.',
                        422,
                        'MENU_NOT_FOUND',
                    );
                }

                if (! $menu->is_available) {
                    throw new DomainException(
                        "Menu {$menu->name} sedang dinonaktifkan oleh {$menu->tenant->name}.",
                        422,
                        'MENU_UNAVAILABLE',
                    );
                }

                if (! $menu->tenant->is_open) {
                    throw new DomainException(
                        "Stan {$menu->tenant->name} sedang tutup sementara.",
                        422,
                        'TENANT_CLOSED',
                    );
                }

                if ($menu->stock < $requestedQty) {
                    $message = $menu->stock === 0
                        ? "Stok {$menu->name} sudah habis."
                        : "Stok {$menu->name} tersisa {$menu->stock} {$menu->unit}.";

                    throw new DomainException($message, 422, 'INSUFFICIENT_STOCK');
                }

                $lineTotal = $menu->price * $requestedQty;
                $tenantId = $menu->tenant_id;

                if (! isset($groupedByTenant[$tenantId])) {
                    $groupedByTenant[$tenantId] = [
                        'tenant' => $menu->tenant,
                        'items' => [],
                        'subtotal' => 0,
                        'max_prep' => $menu->prep_time_minutes,
                    ];
                }

                $groupedByTenant[$tenantId]['items'][] = [
                    'menu' => $menu,
                    'quantity' => $requestedQty,
                    'notes' => $notes,
                    'line_total' => $lineTotal,
                ];
                $groupedByTenant[$tenantId]['subtotal'] += $lineTotal;
                $groupedByTenant[$tenantId]['max_prep'] = max(
                    $groupedByTenant[$tenantId]['max_prep'],
                    $menu->prep_time_minutes,
                );
            }

            ksort($groupedByTenant);

            $now = CarbonImmutable::now();

            // PBI-17: Hitung ETA dinamis per stan berbasis prep_time + beban antrean KDS aktif
            $masterSubtotal = 0;
            $basePrepByTenantId = [];
            $involvedTenants = [];

            foreach ($groupedByTenant as $tenantId => $group) {
                $masterSubtotal += $group['subtotal'];
                $basePrepByTenantId[$tenantId] = $group['max_prep'];
                $involvedTenants[] = $group['tenant'];
            }

            $etaResult = $this->etaCalculatorService->calculateForTenants($basePrepByTenantId, $now);
            $maxOverallEtaMinutes = $etaResult['max_estimated_prep_minutes'];
            $tenantEtaMap = $etaResult['by_tenant'];

            $schedule = $this->scheduleValidationService->evaluate(
                tenants: $involvedTenants,
                maxOverallEtaMinutes: $maxOverallEtaMinutes,
                rawOrderType: $meta['order_type'],
                rawTableNumber: $meta['table_number'] ?? null,
                rawPickupMode: $meta['pickup_mode'],
                rawScheduledPickupAt: $meta['scheduled_pickup_at'] ?? null,
                now: $now,
            );

            if (! $schedule['is_valid']) {
                throw new DomainException(
                    $schedule['error_message'] ?? 'Jadwal pengambilan pesanan tidak valid.',
                    422,
                    $schedule['error_code'] ?? 'INVALID_SCHEDULE',
                );
            }

            $orderType = $schedule['order_type'];
            $pickupMode = $schedule['pickup_mode'];
            $scheduledPickupAt = $schedule['scheduled_pickup_at'];

            $serviceFee = (int) config('eatsy.service_fee_amount', 1000);
            $masterTotal = $masterSubtotal + $serviceFee;
            $overallEstimatedReadyAt = $pickupMode === PickupMode::Scheduled && $scheduledPickupAt !== null
                ? $scheduledPickupAt
                : $etaResult['overall_estimated_ready_at'];

            $order = Order::query()->create([
                'order_code' => $this->generateUniqueOrderCode($now),
                'user_id' => $student->id,
                'order_type' => $orderType,
                'table_number' => $schedule['table_number'],
                'pickup_mode' => $pickupMode,
                'scheduled_pickup_at' => $scheduledPickupAt,
                'estimated_ready_at' => $overallEstimatedReadyAt,
                'subtotal_amount' => $masterSubtotal,
                'service_fee_amount' => $serviceFee,
                'total_amount' => $masterTotal,
                'payment_status' => OrderPaymentStatus::Pending,
                'overall_status' => OrderOverallStatus::PendingPayment,
                'idempotency_key' => $cleanKey,
            ]);

            $stockEvents = [];

            foreach ($groupedByTenant as $tenantId => $group) {
                $tenant = $group['tenant'];
                $subtotal = $group['subtotal'];
                $commission = intdiv($subtotal * $tenant->commission_rate_bps, 10000);
                $netTenantAmount = $subtotal - $commission;
                $tenantEta = $tenantEtaMap[$tenantId];

                $tenantOrder = TenantOrder::query()->create([
                    'order_id' => $order->id,
                    'tenant_id' => $tenant->id,
                    'pickup_code' => $this->generateUniquePickupCode(),
                    'status' => TenantOrderStatus::PendingPayment,
                    'subtotal_amount' => $subtotal,
                    'commission_amount' => $commission,
                    'net_tenant_amount' => $netTenantAmount,
                    'estimated_prep_minutes' => $tenantEta['estimated_prep_minutes'],
                    'estimated_ready_at' => $pickupMode === PickupMode::Scheduled && $scheduledPickupAt !== null
                        ? $scheduledPickupAt
                        : $tenantEta['estimated_ready_at'],
                ]);

                foreach ($group['items'] as $entry) {
                    /** @var Menu $menu */
                    $menu = $entry['menu'];
                    $qty = $entry['quantity'];

                    TenantOrderItem::query()->create([
                        'tenant_order_id' => $tenantOrder->id,
                        'menu_id' => $menu->id,
                        'menu_name_snapshot' => $menu->name,
                        'unit_price_snapshot' => $menu->price,
                        'quantity' => $qty,
                        'line_total' => $entry['line_total'],
                        'notes' => $entry['notes'],
                    ]);

                    $stockBefore = $menu->stock;
                    $stockAfter = $stockBefore - $qty;
                    $menu->stock = $stockAfter;
                    $menu->save();

                    StockMovement::query()->create([
                        'menu_id' => $menu->id,
                        'tenant_order_id' => $tenantOrder->id,
                        'actor_user_id' => $student->id,
                        'change_qty' => -$qty,
                        'stock_before' => $stockBefore,
                        'stock_after' => $stockAfter,
                        'reason' => StockMovementReason::OrderReserved,
                        'created_at' => $now,
                    ]);

                    $stockEvents[] = new MenuStockUpdated(
                        menuId: $menu->id,
                        tenantId: $menu->tenant_id,
                        stock: $stockAfter,
                        isAvailable: $menu->is_available,
                        tenantIsOpen: (bool) $tenant->is_open,
                        reason: StockMovementReason::OrderReserved->value,
                    );
                }
            }

            $expiryMinutes = max(1, (int) config('eatsy.qris_expiry_minutes', 10));
            $expiresAt = $now->addMinutes($expiryMinutes);
            $charge = $this->paymentGateway->createQrisCharge(
                orderCode: $order->order_code,
                amount: $masterTotal,
                expiresAt: $expiresAt,
            );

            Payment::query()->create([
                'order_id' => $order->id,
                'gateway' => $charge->gateway,
                'external_reference' => $charge->externalReference,
                'qris_payload' => $charge->qrisPayload,
                'amount' => $masterTotal,
                'status' => PaymentStatus::Pending,
                'expires_at' => $charge->expiresAt,
            ]);

            $orderId = $order->id;
            $adminActivity = new OrderActivityLogged(
                activityType: 'order_created',
                orderCode: $order->order_code,
                tenantName: null,
                status: $order->overall_status->value,
                totalAmount: $order->total_amount,
                timestamp: $now->toIso8601String(),
            );

            DB::afterCommit(function () use ($stockEvents, $adminActivity, $orderId, $charge): void {
                foreach ($stockEvents as $event) {
                    SafeBroadcast::dispatch($event);
                }
                SafeBroadcast::dispatch($adminActivity);

                ExpireUnpaidOrderJob::dispatch($orderId)->delay($charge->expiresAt);
            });

            return [
                'order' => $order->load(['latestPayment', 'tenantOrders.tenant', 'tenantOrders.items']),
                'created' => true,
            ];
        });
    }

    private function generateUniqueOrderCode(CarbonImmutable $now): string
    {
        $prefix = 'ORD-'.$now->format('Ymd').'-';

        for ($attempt = 0; $attempt < 10; $attempt++) {
            $candidate = $prefix.strtoupper(Str::random(4));
            if (! Order::query()->where('order_code', $candidate)->exists()) {
                return $candidate;
            }
        }

        return $prefix.strtoupper(Str::random(6));
    }

    private function generateUniquePickupCode(): string
    {
        for ($attempt = 0; $attempt < 15; $attempt++) {
            $number = (string) random_int(100, 999);
            $candidate = 'ES-'.$number;
            if (! TenantOrder::query()->where('pickup_code', $candidate)->exists()) {
                return $candidate;
            }
        }

        return 'ES-'.strtoupper(Str::random(4));
    }
}
