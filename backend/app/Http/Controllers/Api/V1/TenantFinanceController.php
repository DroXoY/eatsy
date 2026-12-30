<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Tenant\RequestSettlementRequest;
use App\Http\Resources\Api\V1\SettlementResource;
use App\Http\Resources\Api\V1\TenantWalletLedgerResource;
use App\Models\User;
use App\Services\FinanceSummaryService;
use App\Services\SettlementService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class TenantFinanceController extends Controller
{
    public function __construct(
        private readonly FinanceSummaryService $financeSummaryService,
        private readonly SettlementService $settlementService,
    ) {}

    public function summary(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $tenant = $user->tenant;
        abort_if($tenant === null || ! $tenant->is_active, 403);

        $dateFrom = $request->query('date_from');
        $dateTo = $request->query('date_to');

        $data = $this->financeSummaryService->getTenantSummary(
            tenant: $tenant,
            rawDateFrom: is_string($dateFrom) ? $dateFrom : null,
            rawDateTo: is_string($dateTo) ? $dateTo : null,
        );

        return ApiResponse::success([
            'tenant' => [
                'id' => $data['tenant']->id,
                'name' => $data['tenant']->name,
                'initials' => $data['tenant']->initials,
                'badge_color' => $data['tenant']->badge_color,
                'commission_rate_bps' => $data['tenant']->commission_rate_bps,
                'current_balance' => $data['tenant']->current_balance,
                'bank_name' => $data['tenant']->bank_name,
                'bank_account_number' => $data['tenant']->bank_account_number,
                'bank_account_name' => $data['tenant']->bank_account_name,
            ],
            'period' => $data['period'],
            'summary' => $data['summary'],
            'daily_recap' => $data['daily_recap'],
            'ledgers' => TenantWalletLedgerResource::collection($data['ledgers'])->resolve($request),
        ], 'Rekap keuangan stan berhasil dimuat.');
    }

    public function settlements(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $tenant = $user->tenant;
        abort_if($tenant === null || ! $tenant->is_active, 403);

        $data = $this->settlementService->listForTenant($tenant);

        return ApiResponse::success([
            'tenant' => [
                'id' => $data['tenant']->id,
                'name' => $data['tenant']->name,
                'current_balance' => $data['tenant']->current_balance,
                'escrow_held_amount' => $data['escrow_held_amount'],
                'pending_settlement_amount' => $data['pending_settlement_amount'],
                'available_balance' => $data['available_balance'],
                'bank_name' => $data['tenant']->bank_name,
                'bank_account_number' => $data['tenant']->bank_account_number,
                'bank_account_name' => $data['tenant']->bank_account_name,
            ],
            'settlements' => SettlementResource::collection($data['settlements'])->resolve($request),
        ], 'Riwayat pencairan dana berhasil dimuat.');
    }

    public function requestSettlement(RequestSettlementRequest $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $tenant = $user->tenant;
        abort_if($tenant === null || ! $tenant->is_active, 403);

        $settlement = $this->settlementService->requestByTenant(
            tenant: $tenant,
            data: $request->validated(),
        );

        return ApiResponse::success(
            (new SettlementResource($settlement))->resolve($request),
            'Pengajuan pencairan dana berhasil dikirim ke pengelola kantin.',
            201,
        );
    }
}
