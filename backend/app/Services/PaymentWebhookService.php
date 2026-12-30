<?php

declare(strict_types=1);

namespace App\Services;

use App\Contracts\PaymentGatewayInterface;
use App\Enums\OrderOverallStatus;
use App\Enums\OrderPaymentStatus;
use App\Enums\PaymentGatewayDriver;
use App\Enums\PaymentStatus;
use App\Enums\TenantOrderStatus;
use App\Events\OrderActivityLogged;
use App\Events\OrderPaymentConfirmed;
use App\Events\TenantOrderCreated;
use App\Exceptions\DomainException;
use App\Models\Order;
use App\Models\Payment;
use App\Models\User;
use App\Support\SafeBroadcast;
use Illuminate\Support\Facades\DB;

final class PaymentWebhookService
{
    public function __construct(
        private readonly PaymentGatewayInterface $paymentGateway,
        private readonly SplitPaymentService $splitPaymentService,
        private readonly OrderExpiryService $orderExpiryService,
    ) {}

    /**
     * Memproses webhook pembayaran yang sudah diverifikasi HMAC signature-nya.
     *
     * @param  array<string, mixed>  $payload
     * @return array{order: Order, processed: bool}
     */
    public function handleVerifiedWebhook(array $payload): array
    {
        $parsed = $this->paymentGateway->parseWebhook($payload);

        if (in_array($parsed->status, [PaymentStatus::Expired, PaymentStatus::Failed], true)) {
            $payment = Payment::query()
                ->where('external_reference', $parsed->externalReference)
                ->first();

            if ($payment === null) {
                throw new DomainException('Data pembayaran tidak ditemukan.', 404, 'PAYMENT_NOT_FOUND');
            }

            $processed = $this->orderExpiryService->expireOrFailOrder(
                orderId: $payment->order_id,
                targetStatus: $parsed->status,
                rawPayload: $parsed->rawPayload,
                onlyIfPastDue: false,
            );

            $order = Order::query()
                ->with(['latestPayment', 'tenantOrders.tenant', 'tenantOrders.items'])
                ->findOrFail($payment->order_id);

            return [
                'order' => $order,
                'processed' => $processed,
            ];
        }

        // Status Paid -> transaksi atomik + Split Payment + Broadcast KDS & Pembeli
        return DB::transaction(function () use ($parsed): array {
            /** @var Payment|null $payment */
            $payment = Payment::query()
                ->where('external_reference', $parsed->externalReference)
                ->lockForUpdate()
                ->first();

            if ($payment === null) {
                throw new DomainException('Data pembayaran tidak ditemukan.', 404, 'PAYMENT_NOT_FOUND');
            }

            /** @var Order $order */
            $order = Order::query()
                ->whereKey($payment->order_id)
                ->lockForUpdate()
                ->firstOrFail();

            // Idempotency check: jika bukan pending lagi, jangan proses ulang
            if ($payment->status !== PaymentStatus::Pending) {
                return [
                    'order' => $order->load(['latestPayment', 'tenantOrders.tenant', 'tenantOrders.items']),
                    'processed' => false,
                ];
            }

            if ($parsed->amount > 0 && $parsed->amount !== $payment->amount) {
                throw new DomainException(
                    'Nominal pembayaran webhook tidak sesuai dengan tagihan.',
                    422,
                    'PAYMENT_AMOUNT_MISMATCH',
                );
            }

            $now = now();

            $payment->status = PaymentStatus::Paid;
            $payment->paid_at = $now;
            $payment->raw_webhook_payload = $parsed->rawPayload;
            $payment->save();

            $order->payment_status = OrderPaymentStatus::Paid;
            $order->overall_status = OrderOverallStatus::InProgress;
            $order->save();

            $tenantOrders = $order->tenantOrders()
                ->lockForUpdate()
                ->get();

            foreach ($tenantOrders as $tenantOrder) {
                $tenantOrder->status = TenantOrderStatus::Received;
                $tenantOrder->received_at = $now;
                $tenantOrder->save();
            }

            $this->splitPaymentService->distributeForOrder($order);

            $loadedOrder = $order->load(['latestPayment', 'tenantOrders.order.user', 'tenantOrders.tenant', 'tenantOrders.items']);
            $tenantOrderEvents = $loadedOrder->tenantOrders
                ->map(fn ($to) => new TenantOrderCreated($to))
                ->all();

            $paymentConfirmedEvent = new OrderPaymentConfirmed(
                orderId: $loadedOrder->id,
                orderCode: $loadedOrder->order_code,
                paymentStatus: $loadedOrder->payment_status->value,
                overallStatus: $loadedOrder->overall_status->value,
                paidAt: $now->toIso8601String(),
            );

            $adminEvent = new OrderActivityLogged(
                activityType: 'order_paid',
                orderCode: $loadedOrder->order_code,
                tenantName: null,
                status: $loadedOrder->overall_status->value,
                totalAmount: $loadedOrder->total_amount,
                timestamp: $now->toIso8601String(),
            );

            DB::afterCommit(function () use ($paymentConfirmedEvent, $tenantOrderEvents, $adminEvent): void {
                SafeBroadcast::dispatch($paymentConfirmedEvent);
                foreach ($tenantOrderEvents as $event) {
                    SafeBroadcast::dispatch($event);
                }
                SafeBroadcast::dispatch($adminEvent);
            });

            return [
                'order' => $loadedOrder,
                'processed' => true,
            ];
        });
    }

    /**
     * Simulator demo lokal: menandatangani payload dengan HMAC lalu memproses lewat alur webhook asli.
     *
     * @return array{order: Order, processed: bool}
     */
    public function simulateLocalPayment(Payment $payment, PaymentStatus $outcome, User $actor): array
    {
        if (! app()->environment(['local', 'staging', 'testing'])) {
            throw new DomainException(
                'Simulator pembayaran hanya tersedia di lingkungan lokal/demo.',
                403,
                'SIMULATOR_DISABLED',
            );
        }

        if ($payment->gateway !== PaymentGatewayDriver::SimulatedQris) {
            throw new DomainException(
                'Pembayaran ini tidak menggunakan driver Simulated QRIS.',
                422,
                'UNSUPPORTED_GATEWAY_SIMULATION',
            );
        }

        $order = $payment->order;
        if (! $actor->isAdmin() && $order->user_id !== $actor->id) {
            throw new DomainException(
                'Kamu tidak memiliki akses untuk mensimulasikan pembayaran ini.',
                403,
                'FORBIDDEN',
            );
        }

        $payload = [
            'external_reference' => $payment->external_reference,
            'status' => $outcome->value,
            'amount' => $payment->amount,
            'simulated_by_user_id' => $actor->id,
            'simulated_at' => now()->toIso8601String(),
        ];

        $rawBody = (string) json_encode($payload, JSON_THROW_ON_ERROR);
        $signature = $this->paymentGateway->signWebhookPayload($rawBody);

        if (! $this->paymentGateway->verifyWebhookSignature($rawBody, $signature)) {
            throw new DomainException(
                'Verifikasi tanda tangan webhook simulasi gagal.',
                400,
                'INVALID_WEBHOOK_SIGNATURE',
            );
        }

        return $this->handleVerifiedWebhook($payload);
    }
}
