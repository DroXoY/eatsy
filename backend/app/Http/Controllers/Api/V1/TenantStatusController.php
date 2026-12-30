<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Events\MenuStockUpdated;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Tenant\UpdateTenantStatusRequest;
use App\Http\Resources\Api\V1\TenantResource;
use App\Models\User;
use App\Support\ApiResponse;
use App\Support\SafeBroadcast;
use Illuminate\Http\JsonResponse;

final class TenantStatusController extends Controller
{
    public function update(UpdateTenantStatusRequest $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $tenant = $user->tenant;

        if ($tenant === null || ! $tenant->is_active) {
            return ApiResponse::error(
                'Stan tenant tidak ditemukan atau sedang nonaktif.',
                403,
                'TENANT_INACTIVE',
            );
        }

        $tenant->is_open = (bool) $request->validated('is_open');
        $tenant->save();

        SafeBroadcast::dispatch(new MenuStockUpdated(
            menuId: null,
            tenantId: $tenant->id,
            stock: null,
            isAvailable: null,
            tenantIsOpen: $tenant->is_open,
            reason: 'tenant_status_changed',
        ));

        return ApiResponse::success(
            (new TenantResource($tenant))->resolve($request),
            $tenant->is_open ? 'Stan berhasil dibuka.' : 'Stan ditutup sementara.',
        );
    }
}
