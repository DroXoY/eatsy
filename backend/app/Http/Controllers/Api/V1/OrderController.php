<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\OrderPaymentStatus;
use App\Enums\PaymentStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\Api\V1\OrderResource;
use App\Models\Order;
use App\Models\User;
use App\Services\OrderExpiryService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class OrderController extends Controller
{
    public function __construct(
        private readonly OrderExpiryService $orderExpiryService,
    ) {}

    public function index(Request $request): JsonResponse
    {
        /** @var User $student */
        $student = $request->user();

        $overdueOrderIds = Order::query()
            ->where('user_id', $student->id)
            ->where('payment_status', OrderPaymentStatus::Pending)
            ->whereHas('payments', fn ($q) => $q->where('status', PaymentStatus::Pending)->where('expires_at', '<=', now()))
            ->pluck('id')
            ->all();

        foreach ($overdueOrderIds as $overdueOrderId) {
            $this->orderExpiryService->expireOrFailOrder((int) $overdueOrderId, PaymentStatus::Expired, null, true);
        }

        $orders = Order::query()
            ->with(['latestPayment', 'tenantOrders.tenant', 'tenantOrders.items', 'tenantOrders.refund'])
            ->where('user_id', $student->id)
            ->latest('id')
            ->limit(30)
            ->get();

        return ApiResponse::success(
            OrderResource::collection($orders)->resolve($request),
            'Daftar pesanan berhasil dimuat.',
        );
    }

    public function show(Request $request, string $orderCode): JsonResponse
    {
        /** @var User $student */
        $student = $request->user();

        $order = Order::query()
            ->with(['latestPayment', 'tenantOrders.tenant', 'tenantOrders.items', 'tenantOrders.refund'])
            ->where('order_code', $orderCode)
            ->first();

        if ($order === null) {
            return ApiResponse::error('Pesanan tidak ditemukan.', 404, 'ORDER_NOT_FOUND');
        }

        if ($order->user_id !== $student->id && ! $student->isAdmin()) {
            return ApiResponse::error(
                'Kamu tidak memiliki izin untuk melihat pesanan ini.',
                403,
                'FORBIDDEN',
            );
        }

        if (
            $order->payment_status === OrderPaymentStatus::Pending
            && $order->latestPayment !== null
            && $order->latestPayment->status === PaymentStatus::Pending
            && $order->latestPayment->expires_at->isPast()
        ) {
            if ($this->orderExpiryService->expireOrFailOrder($order->id, PaymentStatus::Expired, null, true)) {
                $order->refresh()->load(['latestPayment', 'tenantOrders.tenant', 'tenantOrders.items', 'tenantOrders.refund']);
            }
        }

        return ApiResponse::success(
            (new OrderResource($order))->resolve($request),
            'Detail pesanan berhasil dimuat.',
        );
    }
}
