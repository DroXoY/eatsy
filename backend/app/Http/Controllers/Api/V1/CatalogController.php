<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\Api\V1\MenuCategoryResource;
use App\Http\Resources\Api\V1\MenuResource;
use App\Http\Resources\Api\V1\TenantResource;
use App\Services\CatalogService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class CatalogController extends Controller
{
    public function __construct(
        private readonly CatalogService $catalogService,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $catalog = $this->catalogService->getPublicCatalog([
            'search' => $request->string('search')->toString(),
            'tenant_slug' => $request->string('tenant_slug')->toString(),
            'category_slug' => $request->string('category_slug')->toString(),
        ]);

        return ApiResponse::success([
            'tenants' => TenantResource::collection($catalog['tenants'])->resolve($request),
            'categories' => MenuCategoryResource::collection($catalog['categories'])->resolve($request),
            'menus' => MenuResource::collection($catalog['menus'])->resolve($request),
        ], 'Katalog kantin berhasil dimuat.');
    }
}
