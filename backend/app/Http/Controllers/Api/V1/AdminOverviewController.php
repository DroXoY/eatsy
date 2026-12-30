<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\Api\V1\OrderResource;
use App\Services\AdminOverviewService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

final class AdminOverviewController extends Controller
{
    public function __construct(
        private readonly AdminOverviewService $adminOverviewService,
    ) {}

    public function index(Request $request): JsonResponse
    {
        Gate::authorize('admin.overview');

        $overview = $this->adminOverviewService->getOverview();

        return ApiResponse::success([
            'metrics' => $overview['metrics'],
            'tenant_breakdown' => $overview['tenant_breakdown'],
            'recent_orders' => OrderResource::collection($overview['recent_orders'])->resolve($request),
        ], 'Ringkasan operasional kantin berhasil dimuat.');
    }
}
