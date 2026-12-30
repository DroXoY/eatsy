<?php

declare(strict_types=1);

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

final class MenuStockUpdated implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public bool $afterCommit = true;

    public function __construct(
        public readonly ?int $menuId,
        public readonly int $tenantId,
        public readonly ?int $stock,
        public readonly ?bool $isAvailable,
        public readonly bool $tenantIsOpen,
        public readonly string $reason,
    ) {}

    /**
     * @return array<int, Channel>
     */
    public function broadcastOn(): array
    {
        return [
            new Channel('catalog'),
        ];
    }

    public function broadcastAs(): string
    {
        return 'menu.stock.updated';
    }

    /**
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        return [
            'menu_id' => $this->menuId,
            'tenant_id' => $this->tenantId,
            'stock' => $this->stock,
            'is_available' => $this->isAvailable,
            'tenant_is_open' => $this->tenantIsOpen,
            'reason' => $this->reason,
            'timestamp' => now()->toIso8601String(),
        ];
    }
}
