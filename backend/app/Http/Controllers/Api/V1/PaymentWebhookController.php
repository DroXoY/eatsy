<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\PaymentStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Payment\SimulatePaymentRequest;
use App\Http\Resources\Api\V1\OrderResource;
use App\Models\Payment;
use App\Models\User;
use App\Services\PaymentWebhookService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class PaymentWebhookController extends Controller
{
    public function __construct(
        private readonly PaymentWebhookService $paymentWebhookService,
    ) {}

    public function handle(Request $request): JsonResponse
    {
        /** @var array<string, mixed> $payload */
        $payload = $request->json()->all();
        $result = $this->paymentWebhookService->handleVerifiedWebhook($payload);

        return ApiResponse::success(
            [
                'processed' => $result['processed'],
                'order' => (new OrderResource($result['order']))->resolve($request),
            ],
            $result['processed']
                ? 'Webhook pembayaran berhasil diproses.'
                : 'Webhook pembayaran sudah pernah diproses sebelumnya (idempotent).',
        );
    }

    public function simulate(SimulatePaymentRequest $request, Payment $payment): JsonResponse
    {
        /** @var User $actor */
        $actor = $request->user();
        $outcome = PaymentStatus::from((string) $request->validated('outcome'));

        $result = $this->paymentWebhookService->simulateLocalPayment($payment, $outcome, $actor);

        $message = match ($outcome) {
            PaymentStatus::Paid => 'Simulasi pembayaran lunas berhasil. Pesanan diteruskan ke dapur stan.',
            PaymentStatus::Expired => 'Simulasi QRIS kedaluwarsa berhasil. Stok menu telah dikembalikan.',
            default => 'Simulasi pembayaran gagal berhasil. Stok menu telah dikembalikan.',
        };

        return ApiResponse::success(
            [
                'processed' => $result['processed'],
                'order' => (new OrderResource($result['order']))->resolve($request),
            ],
            $message,
        );
    }
}
