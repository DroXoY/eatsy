<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\SettlementStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Admin\StoreSettlementRequest;
use App\Http\Requests\Api\V1\Admin\UpdateSettlementRequest;
use App\Http\Resources\Api\V1\SettlementResource;
use App\Models\Settlement;
use App\Models\User;
use App\Services\SettlementService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

final class AdminSettlementController extends Controller
{
    public function __construct(
        private readonly SettlementService $settlementService,
    ) {}

    public function index(Request $request): JsonResponse
    {
        Gate::authorize('admin.settlements');

        $rawTenantId = $request->query('tenant_id');
        $tenantId = is_numeric($rawTenantId) ? (int) $rawTenantId : null;
        $status = $request->query('status');

        $data = $this->settlementService->listForAdmin(
            tenantId: $tenantId,
            status: is_string($status) ? $status : null,
        );

        return ApiResponse::success([
            'settlements' => SettlementResource::collection($data['settlements'])->resolve($request),
            'tenants' => $data['tenants'],
        ], 'Daftar pencairan dana (settlement) berhasil dimuat.');
    }

    public function store(StoreSettlementRequest $request): JsonResponse
    {
        Gate::authorize('admin.settlements');

        /** @var User $admin */
        $admin = $request->user();
        $validated = $request->validated();

        $settlement = $this->settlementService->createSettlement($admin, [
            'tenant_id' => (int) $validated['tenant_id'],
            'period_start' => (string) $validated['period_start'],
            'period_end' => (string) $validated['period_end'],
            'net_payout_amount' => isset($validated['net_payout_amount']) ? (int) $validated['net_payout_amount'] : null,
            'proof_reference' => $validated['proof_reference'] ?? null,
        ]);

        return ApiResponse::success(
            (new SettlementResource($settlement))->resolve($request),
            "Pencairan dana {$settlement->settlement_code} berhasil dibuat.",
            201,
        );
    }

    public function update(UpdateSettlementRequest $request, Settlement $settlement): JsonResponse
    {
        Gate::authorize('admin.settlements');

        /** @var User $admin */
        $admin = $request->user();
        $targetStatus = SettlementStatus::from((string) $request->validated('status'));
        $proofReference = $request->validated('proof_reference');

        $updated = $this->settlementService->updateStatus(
            admin: $admin,
            settlement: $settlement,
            targetStatus: $targetStatus,
            proofReference: is_string($proofReference) ? $proofReference : null,
        );

        return ApiResponse::success(
            (new SettlementResource($updated))->resolve($request),
            "Status settlement {$updated->settlement_code} diperbarui menjadi {$updated->status->label()}.",
        );
    }
}
