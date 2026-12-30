<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Cart\EstimateCartRequest;
use App\Services\CartEstimateService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

final class CartController extends Controller
{
    public function __construct(
        private readonly CartEstimateService $cartEstimateService,
    ) {}

    public function estimate(EstimateCartRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $estimate = $this->cartEstimateService->estimate(
            requestedItems: $validated['items'],
            context: [
                'order_type' => $validated['order_type'] ?? null,
                'table_number' => $validated['table_number'] ?? null,
                'pickup_mode' => $validated['pickup_mode'] ?? null,
                'scheduled_pickup_at' => $validated['scheduled_pickup_at'] ?? null,
            ],
        );

        return ApiResponse::success($estimate, 'Estimasi keranjang berhasil dihitung.');
    }
}
