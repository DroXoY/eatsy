<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\StockMovementReason;
use App\Events\MenuStockUpdated;
use App\Models\Menu;
use App\Models\StockMovement;
use App\Models\Tenant;
use App\Models\User;
use App\Support\SafeBroadcast;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

final class TenantMenuService
{
    /**
     * @param  array<string, mixed>  $data
     */
    public function createMenu(Tenant $tenant, User $actor, array $data, ?UploadedFile $image = null): Menu
    {
        return DB::transaction(function () use ($tenant, $actor, $data, $image): Menu {
            $imageUrl = $image !== null ? $this->storeMenuImage($image) : null;
            $initialStock = max(0, (int) ($data['stock'] ?? 0));

            $menu = Menu::query()->create([
                'tenant_id' => $tenant->id,
                'category_id' => (int) $data['category_id'],
                'name' => trim((string) $data['name']),
                'description' => isset($data['description']) && trim((string) $data['description']) !== ''
                    ? trim((string) $data['description'])
                    : null,
                'price' => (int) $data['price'],
                'stock' => $initialStock,
                'unit' => trim((string) ($data['unit'] ?? 'porsi')),
                'prep_time_minutes' => (int) ($data['prep_time_minutes'] ?? $tenant->default_prep_minutes),
                'tag' => isset($data['tag']) && trim((string) $data['tag']) !== ''
                    ? trim((string) $data['tag'])
                    : null,
                'image_url' => $imageUrl,
                'is_available' => array_key_exists('is_available', $data) ? (bool) $data['is_available'] : true,
            ]);

            if ($initialStock > 0) {
                StockMovement::query()->create([
                    'menu_id' => $menu->id,
                    'actor_user_id' => $actor->id,
                    'change_qty' => $initialStock,
                    'stock_before' => 0,
                    'stock_after' => $initialStock,
                    'reason' => StockMovementReason::ManualRestock,
                    'created_at' => now(),
                ]);
            }

            $loaded = $menu->load(['tenant', 'category']);

            DB::afterCommit(function () use ($loaded): void {
                SafeBroadcast::dispatch(new MenuStockUpdated(
                    menuId: $loaded->id,
                    tenantId: $loaded->tenant_id,
                    stock: $loaded->stock,
                    isAvailable: $loaded->is_available,
                    tenantIsOpen: (bool) $loaded->tenant?->is_open,
                    reason: 'menu_created',
                ));
            });

            return $loaded;
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function updateMenu(Menu $menu, array $data, ?UploadedFile $image = null): Menu
    {
        return DB::transaction(function () use ($menu, $data, $image): Menu {
            $updates = [];

            if (array_key_exists('category_id', $data)) {
                $updates['category_id'] = (int) $data['category_id'];
            }
            if (array_key_exists('name', $data)) {
                $updates['name'] = trim((string) $data['name']);
            }
            if (array_key_exists('description', $data)) {
                $desc = trim((string) ($data['description'] ?? ''));
                $updates['description'] = $desc !== '' ? $desc : null;
            }
            if (array_key_exists('price', $data)) {
                $updates['price'] = (int) $data['price'];
            }
            if (array_key_exists('unit', $data)) {
                $updates['unit'] = trim((string) $data['unit']);
            }
            if (array_key_exists('prep_time_minutes', $data)) {
                $updates['prep_time_minutes'] = (int) $data['prep_time_minutes'];
            }
            if (array_key_exists('tag', $data)) {
                $tag = trim((string) ($data['tag'] ?? ''));
                $updates['tag'] = $tag !== '' ? $tag : null;
            }
            if (array_key_exists('is_available', $data)) {
                $updates['is_available'] = (bool) $data['is_available'];
            }
            if ($image !== null) {
                $oldPath = $this->extractStoragePath($menu->image_url);
                $updates['image_url'] = $this->storeMenuImage($image);
                if ($oldPath !== null) {
                    Storage::disk('public')->delete($oldPath);
                }
            }

            if ($updates !== []) {
                $menu->fill($updates)->save();
            }

            $loaded = $menu->refresh()->load(['tenant', 'category']);

            if ($updates !== []) {
                DB::afterCommit(function () use ($loaded): void {
                    SafeBroadcast::dispatch(new MenuStockUpdated(
                        menuId: $loaded->id,
                        tenantId: $loaded->tenant_id,
                        stock: $loaded->stock,
                        isAvailable: $loaded->is_available,
                        tenantIsOpen: (bool) $loaded->tenant?->is_open,
                        reason: 'menu_updated',
                    ));
                });
            }

            return $loaded;
        });
    }

    public function deleteMenu(Menu $menu): void
    {
        $menu->loadMissing('tenant');
        $menuId = $menu->id;
        $tenantId = $menu->tenant_id;
        $tenantIsOpen = (bool) $menu->tenant?->is_open;

        $menu->delete();

        SafeBroadcast::dispatch(new MenuStockUpdated(
            menuId: $menuId,
            tenantId: $tenantId,
            stock: 0,
            isAvailable: false,
            tenantIsOpen: $tenantIsOpen,
            reason: 'menu_deleted',
        ));
    }

    private function storeMenuImage(UploadedFile $image): string
    {
        $extension = strtolower($image->guessExtension() ?: $image->getClientOriginalExtension() ?: 'jpg');
        $filename = Str::uuid()->toString().'.'.$extension;
        $storedPath = $image->storeAs('menus', $filename, 'public');

        return '/storage/'.ltrim((string) $storedPath, '/');
    }

    private function extractStoragePath(?string $imageUrl): ?string
    {
        if ($imageUrl === null || ! str_starts_with($imageUrl, '/storage/')) {
            return null;
        }

        return substr($imageUrl, strlen('/storage/'));
    }
}
