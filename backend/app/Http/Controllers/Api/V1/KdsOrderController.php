<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\TenantOrderStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Tenant\CancelTenantOrderRequest;
use App\Http\Requests\Api\V1\Tenant\UpdateTenantOrderStatusRequest;
use App\Http\Requests\Api\V1\Tenant\VerifyPickupRequest;
use App\Http\Resources\Api\V1\TenantOrderResource;
use App\Http\Resources\Api\V1\TenantResource;
use App\Models\TenantOrder;
use App\Models\User;
use App\Services\KdsOrderService;
use App\Services\RefundService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

final class KdsOrderController extends Controller
{
    public function __construct(
        private readonly KdsOrderService $kdsOrderService,
        private readonly RefundService $refundService,
    ) {}

    public function index(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', TenantOrder::class);

        /** @var User $user */
        $user = $request->user();
        $tenant = $user->tenant;
        abort_if($tenant === null, 403);

        $data = $this->kdsOrderService->listForTenant($tenant);

        return ApiResponse::success([
            'tenant' => (new TenantResource($data['tenant']))->resolve($request),
            'counts' => $data['counts'],
            'active_orders' => TenantOrderResource::collection($data['active_orders'])->resolve($request),
            'completed_today' => TenantOrderResource::collection($data['completed_today'])->resolve($request),
        ], 'Antrean KDS berhasil dimuat.');
    }

    public function updateStatus(UpdateTenantOrderStatusRequest $request, TenantOrder $tenantOrder): JsonResponse
    {
        Gate::authorize('updateStatus', $tenantOrder);

        $targetStatus = TenantOrderStatus::from((string) $request->validated('status'));
        $updated = $this->kdsOrderService->transitionStatus($tenantOrder, $targetStatus);

        return ApiResponse::success(
            (new TenantOrderResource($updated))->resolve($request),
            "Status pesanan {$updated->pickup_code} diperbarui menjadi {$updated->status->label()}.",
        );
    }

    public function verifyPickup(VerifyPickupRequest $request, TenantOrder $tenantOrder): JsonResponse
    {
        Gate::authorize('verifyPickup', $tenantOrder);

        $pickupCode = (string) $request->validated('pickup_code');
        $verified = $this->kdsOrderService->verifyPickup($tenantOrder, $pickupCode);

        return ApiResponse::success(
            (new TenantOrderResource($verified))->resolve($request),
            "Kode pengambilan {$verified->pickup_code} terverifikasi. Pesanan ditandai sudah diambil.",
        );
    }

    public function cancel(CancelTenantOrderRequest $request, TenantOrder $tenantOrder): JsonResponse
    {
        Gate::authorize('cancel', $tenantOrder);

        /** @var User $tenantOwner */
        $tenantOwner = $request->user();
        $cancelled = $this->refundService->cancelByTenant(
            tenantOwner: $tenantOwner,
            tenantOrder: $tenantOrder,
            reason: (string) $request->validated('reason'),
        );

        return ApiResponse::success(
            (new TenantOrderResource($cancelled))->resolve($request),
            "Pesanan {$cancelled->pickup_code} dibatalkan. Stok dikembalikan dan refund parsial dicatat.",
        );
    }
}
