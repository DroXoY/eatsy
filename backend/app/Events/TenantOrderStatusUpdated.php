<?php

declare(strict_types=1);

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

final class TenantOrderStatusUpdated implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public bool $afterCommit = true;

    public function __construct(
        public readonly int $orderId,
        public readonly string $orderCode,
        public readonly int $tenantOrderId,
        public readonly int $tenantId,
        public readonly string $tenantName,
        public readonly string $pickupCode,
        public readonly string $status,
        public readonly string $statusLabel,
        public readonly string $overallStatus,
        public readonly string $updatedAt,
    ) {}

    /**
     * @return array<int, PrivateChannel>
     */
    public function broadcastOn(): array
    {
        return [
            new PrivateChannel('order.'.$this->orderId),
            new PrivateChannel('tenant.'.$this->tenantId),
        ];
    }

    public function broadcastAs(): string
    {
        return 'tenant.order.status.updated';
    }

    /**
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        return [
            'order_id' => $this->orderId,
            'order_code' => $this->orderCode,
            'tenant_order_id' => $this->tenantOrderId,
            'tenant_id' => $this->tenantId,
            'tenant_name' => $this->tenantName,
            'pickup_code' => $this->pickupCode,
            'status' => $this->status,
            'status_label' => $this->statusLabel,
            'overall_status' => $this->overallStatus,
            'updated_at' => $this->updatedAt,
        ];
    }
}
