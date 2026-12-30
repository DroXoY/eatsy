<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\StockMovementReason;
use App\Events\MenuStockUpdated;
use App\Models\Menu;
use App\Models\StockMovement;
use App\Models\User;
use App\Support\SafeBroadcast;
use Illuminate\Support\Facades\DB;

final class StockService
{
    public function setManualStock(Menu $menu, int $newStock, User $actor): Menu
    {
        $sanitizedStock = max(0, $newStock);

        return DB::transaction(function () use ($menu, $sanitizedStock, $actor): Menu {
            /** @var Menu $lockedMenu */
            $lockedMenu = Menu::query()
                ->whereKey($menu->id)
                ->lockForUpdate()
                ->firstOrFail();

            $stockBefore = $lockedMenu->stock;
            $delta = $sanitizedStock - $stockBefore;

            $lockedMenu->stock = $sanitizedStock;
            $lockedMenu->save();

            if ($delta !== 0) {
                $reason = $delta > 0
                    ? StockMovementReason::ManualRestock
                    : StockMovementReason::ManualAdjust;

                StockMovement::query()->create([
                    'menu_id' => $lockedMenu->id,
                    'actor_user_id' => $actor->id,
                    'change_qty' => $delta,
                    'stock_before' => $stockBefore,
                    'stock_after' => $sanitizedStock,
                    'reason' => $reason,
                    'created_at' => now(),
                ]);

                $loaded = $lockedMenu->load(['tenant', 'category']);

                DB::afterCommit(function () use ($loaded, $reason): void {
                    SafeBroadcast::dispatch(new MenuStockUpdated(
                        menuId: $loaded->id,
                        tenantId: $loaded->tenant_id,
                        stock: $loaded->stock,
                        isAvailable: $loaded->is_available,
                        tenantIsOpen: (bool) $loaded->tenant?->is_open,
                        reason: $reason->value,
                    ));
                });

                return $loaded;
            }

            return $lockedMenu->load(['tenant', 'category']);
        });
    }
}
