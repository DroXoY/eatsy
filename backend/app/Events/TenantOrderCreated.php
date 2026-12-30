<?php

declare(strict_types=1);

namespace App\Events;

use App\Http\Resources\Api\V1\TenantOrderResource;
use App\Models\TenantOrder;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

final class TenantOrderCreated implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public bool $afterCommit = true;

    public function __construct(
        public readonly TenantOrder $tenantOrder,
    ) {}

    /**
     * @return array<int, PrivateChannel>
     */
    public function broadcastOn(): array
    {
        return [
            new PrivateChannel('tenant.'.$this->tenantOrder->tenant_id),
        ];
    }

    public function broadcastAs(): string
    {
        return 'tenant.order.created';
    }

    /**
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        $loaded = $this->tenantOrder->loadMissing(['order.user', 'tenant', 'items']);

        return [
            'tenant_order' => (new TenantOrderResource($loaded))->resolve(),
        ];
    }
}
