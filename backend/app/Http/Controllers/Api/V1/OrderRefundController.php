<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Order\StoreRefundRequest;
use App\Http\Resources\Api\V1\RefundResource;
use App\Models\TenantOrder;
use App\Models\User;
use App\Services\RefundService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

final class OrderRefundController extends Controller
{
    public function __construct(
        private readonly RefundService $refundService,
    ) {}

    public function store(StoreRefundRequest $request, TenantOrder $tenantOrder): JsonResponse
    {
        $tenantOrder->loadMissing('order');
        Gate::authorize('requestRefund', $tenantOrder);

        /** @var User $student */
        $student = $request->user();
        $refund = $this->refundService->requestByStudent(
            student: $student,
            tenantOrder: $tenantOrder,
            reason: (string) $request->validated('reason'),
        );

        return ApiResponse::success(
            (new RefundResource($refund))->resolve($request),
            "Pengajuan pembatalan untuk pesanan {$tenantOrder->pickup_code} berhasil dikirim.",
            201,
        );
    }
}
