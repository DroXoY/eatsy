<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Admin\StoreAdminTenantRequest;
use App\Http\Requests\Api\V1\Admin\UpdateAdminTenantRequest;
use App\Http\Resources\Api\V1\AdminTenantResource;
use App\Models\Tenant;
use App\Services\AdminTenantService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

final class AdminTenantController extends Controller
{
    public function __construct(
        private readonly AdminTenantService $adminTenantService,
    ) {}

    public function index(Request $request): JsonResponse
    {
        Gate::authorize('admin.tenants');

        $search = $request->query('search');
        $isActiveParam = $request->query('is_active');
        $isActive = null;
        if ($isActiveParam !== null && $isActiveParam !== '') {
            $isActive = filter_var($isActiveParam, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
        }

        $tenants = $this->adminTenantService->listTenants(
            search: is_string($search) ? $search : null,
            isActive: $isActive,
        );

        return ApiResponse::success(
            AdminTenantResource::collection($tenants)->resolve($request),
            'Daftar stan tenant berhasil dimuat.',
        );
    }

    public function store(StoreAdminTenantRequest $request): JsonResponse
    {
        Gate::authorize('admin.tenants');

        $tenant = $this->adminTenantService->createTenant($request->validated());

        return ApiResponse::success(
            (new AdminTenantResource($tenant))->resolve($request),
            "Stan {$tenant->name} dan akun pemilik berhasil didaftarkan.",
            201,
        );
    }

    public function update(UpdateAdminTenantRequest $request, Tenant $tenant): JsonResponse
    {
        Gate::authorize('admin.tenants');

        $updated = $this->adminTenantService->updateTenant($tenant, $request->validated());

        return ApiResponse::success(
            (new AdminTenantResource($updated))->resolve($request),
            "Profil stan {$updated->name} berhasil diperbarui.",
        );
    }
}
