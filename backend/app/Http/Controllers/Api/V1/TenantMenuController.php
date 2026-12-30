<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Tenant\StoreMenuRequest;
use App\Http\Requests\Api\V1\Tenant\UpdateMenuRequest;
use App\Http\Requests\Api\V1\Tenant\UpdateMenuStockRequest;
use App\Http\Resources\Api\V1\MenuCategoryResource;
use App\Http\Resources\Api\V1\MenuResource;
use App\Http\Resources\Api\V1\StockMovementResource;
use App\Http\Resources\Api\V1\TenantResource;
use App\Models\Menu;
use App\Models\MenuCategory;
use App\Models\User;
use App\Services\StockService;
use App\Services\TenantMenuService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

final class TenantMenuController extends Controller
{
    public function __construct(
        private readonly TenantMenuService $tenantMenuService,
        private readonly StockService $stockService,
    ) {}

    public function index(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Menu::class);

        /** @var User $user */
        $user = $request->user();
        $tenant = $user->tenant;
        abort_if($tenant === null, 403);

        $menus = Menu::query()
            ->with(['tenant', 'category'])
            ->where('tenant_id', $tenant->id)
            ->orderByDesc('is_available')
            ->orderBy('id')
            ->get();

        $categories = MenuCategory::query()->ordered()->get();

        return ApiResponse::success([
            'tenant' => (new TenantResource($tenant))->resolve($request),
            'categories' => MenuCategoryResource::collection($categories)->resolve($request),
            'menus' => MenuResource::collection($menus)->resolve($request),
        ], 'Daftar menu tenant berhasil dimuat.');
    }

    public function store(StoreMenuRequest $request): JsonResponse
    {
        Gate::authorize('create', Menu::class);

        /** @var User $user */
        $user = $request->user();
        $tenant = $user->tenant;
        abort_if($tenant === null, 403);

        $menu = $this->tenantMenuService->createMenu(
            $tenant,
            $user,
            $request->validated(),
            $request->file('image'),
        );

        return ApiResponse::success(
            (new MenuResource($menu))->resolve($request),
            'Menu baru berhasil ditambahkan.',
            201,
        );
    }

    public function update(UpdateMenuRequest $request, Menu $menu): JsonResponse
    {
        Gate::authorize('update', $menu);

        $updated = $this->tenantMenuService->updateMenu(
            $menu,
            $request->validated(),
            $request->file('image'),
        );

        return ApiResponse::success(
            (new MenuResource($updated))->resolve($request),
            'Detail menu berhasil diperbarui.',
        );
    }

    public function destroy(Menu $menu): JsonResponse
    {
        Gate::authorize('delete', $menu);

        $this->tenantMenuService->deleteMenu($menu);

        return ApiResponse::success(null, 'Menu berhasil dihapus dari katalog.');
    }

    public function updateStock(UpdateMenuStockRequest $request, Menu $menu): JsonResponse
    {
        Gate::authorize('updateStock', $menu);

        /** @var User $user */
        $user = $request->user();
        $updated = $this->stockService->setManualStock(
            $menu,
            (int) $request->validated('stock'),
            $user,
        );

        return ApiResponse::success(
            (new MenuResource($updated))->resolve($request),
            'Stok menu berhasil diperbarui.',
        );
    }

    public function stockMovements(Request $request, Menu $menu): JsonResponse
    {
        Gate::authorize('updateStock', $menu);

        $movements = $menu->stockMovements()
            ->with('actor')
            ->latest('id')
            ->limit(30)
            ->get();

        return ApiResponse::success(
            StockMovementResource::collection($movements)->resolve($request),
            'Riwayat mutasi stok berhasil dimuat.',
        );
    }
}
