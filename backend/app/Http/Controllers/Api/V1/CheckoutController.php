<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\OrderType;
use App\Enums\PickupMode;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Checkout\CheckoutRequest;
use App\Http\Resources\Api\V1\OrderResource;
use App\Models\User;
use App\Services\CheckoutService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

final class CheckoutController extends Controller
{
    public function __construct(
        private readonly CheckoutService $checkoutService,
    ) {}

    public function store(CheckoutRequest $request): JsonResponse
    {
        $idempotencyKey = (string) $request->header('Idempotency-Key', '');
        if (trim($idempotencyKey) === '') {
            return ApiResponse::error(
                'Header Idempotency-Key wajib dikirim untuk mencegah pesanan ganda.',
                422,
                'MISSING_IDEMPOTENCY_KEY',
            );
        }

        /** @var User $student */
        $student = $request->user();
        $validated = $request->validated();

        $result = $this->checkoutService->checkout(
            student: $student,
            items: $validated['items'],
            meta: [
                'order_type' => (string) ($validated['order_type'] ?? OrderType::SelfOrder->value),
                'table_number' => $validated['table_number'] ?? null,
                'pickup_mode' => (string) ($validated['pickup_mode'] ?? PickupMode::Asap->value),
                'scheduled_pickup_at' => $validated['scheduled_pickup_at'] ?? null,
            ],
            idempotencyKey: $idempotencyKey,
        );

        return ApiResponse::success(
            (new OrderResource($result['order']))->resolve($request),
            $result['created']
                ? 'Tagihan QRIS berhasil dibuat. Silakan selesaikan pembayaran sebelum waktu habis.'
                : 'Tagihan QRIS yang sudah ada berhasil dimuat kembali.',
            $result['created'] ? 201 : 200,
        );
    }
}
