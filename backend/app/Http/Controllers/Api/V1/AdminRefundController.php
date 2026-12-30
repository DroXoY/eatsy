<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\RefundStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Admin\UpdateRefundRequest;
use App\Http\Resources\Api\V1\RefundResource;
use App\Models\Refund;
use App\Models\User;
use App\Services\RefundService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

final class AdminRefundController extends Controller
{
    public function __construct(
        private readonly RefundService $refundService,
    ) {}

    public function index(Request $request): JsonResponse
    {
        Gate::authorize('admin.refunds');

        $status = $request->query('status');
        $refunds = $this->refundService->listForAdmin(is_string($status) ? $status : null);

        return ApiResponse::success(
            RefundResource::collection($refunds)->resolve($request),
            'Daftar pengajuan & riwayat refund berhasil dimuat.',
        );
    }

    public function update(UpdateRefundRequest $request, Refund $refund): JsonResponse
    {
        Gate::authorize('admin.refunds');

        /** @var User $admin */
        $admin = $request->user();
        $targetStatus = RefundStatus::from((string) $request->validated('status'));

        $updated = $this->refundService->updateByAdmin($admin, $refund, $targetStatus);

        return ApiResponse::success(
            (new RefundResource($updated))->resolve($request),
            "Status refund berhasil diperbarui menjadi {$updated->status->label()}.",
        );
    }
}
