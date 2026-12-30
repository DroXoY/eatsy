<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Menu;
use App\Models\MenuCategory;
use App\Models\Tenant;
use Illuminate\Database\Eloquent\Collection;

final class CatalogService
{
    /**
     * @param  array{search?: string|null, tenant_slug?: string|null, category_slug?: string|null}  $filters
     * @return array{tenants: Collection<int, Tenant>, categories: Collection<int, MenuCategory>, menus: Collection<int, Menu>}
     */
    public function getPublicCatalog(array $filters = []): array
    {
        $tenants = Tenant::query()
            ->active()
            ->withCount(['menus' => fn ($query) => $query->where('is_available', true)])
            ->orderBy('id')
            ->get();

        $categories = MenuCategory::query()
            ->ordered()
            ->get();

        $menusQuery = Menu::query()
            ->with(['tenant', 'category'])
            ->where('is_available', true)
            ->whereHas('tenant', fn ($query) => $query->where('is_active', true));

        $search = isset($filters['search']) ? trim($filters['search']) : '';
        if ($search !== '') {
            $menusQuery->where(function ($query) use ($search): void {
                $query->where('name', 'like', "%{$search}%")
                    ->orWhereHas('tenant', fn ($tq) => $tq->where('name', 'like', "%{$search}%"))
                    ->orWhereHas('category', fn ($cq) => $cq->where('name', 'like', "%{$search}%"));
            });
        }

        $tenantSlug = isset($filters['tenant_slug']) ? trim($filters['tenant_slug']) : '';
        if ($tenantSlug !== '') {
            $menusQuery->whereHas('tenant', fn ($query) => $query->where('slug', $tenantSlug));
        }

        $categorySlug = isset($filters['category_slug']) ? trim($filters['category_slug']) : '';
        if ($categorySlug !== '') {
            $menusQuery->whereHas('category', fn ($query) => $query->where('slug', $categorySlug));
        }

        $menus = $menusQuery
            ->orderBy('tenant_id')
            ->orderBy('id')
            ->get();

        return [
            'tenants' => $tenants,
            'categories' => $categories,
            'menus' => $menus,
        ];
    }
}
