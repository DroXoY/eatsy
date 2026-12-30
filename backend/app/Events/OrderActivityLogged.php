<?php

declare(strict_types=1);

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

final class OrderActivityLogged implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public bool $afterCommit = true;

    public function __construct(
        public readonly string $activityType,
        public readonly ?string $orderCode,
        public readonly ?string $tenantName,
        public readonly ?string $status,
        public readonly ?int $totalAmount,
        public readonly string $timestamp,
    ) {}

    /**
     * @return array<int, PrivateChannel>
     */
    public function broadcastOn(): array
    {
        return [
            new PrivateChannel('admin.monitoring'),
        ];
    }

    public function broadcastAs(): string
    {
        return 'order.activity.logged';
    }

    /**
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        return [
            'activity_type' => $this->activityType,
            'order_code' => $this->orderCode,
            'tenant_name' => $this->tenantName,
            'status' => $this->status,
            'total_amount' => $this->totalAmount,
            'timestamp' => $this->timestamp,
        ];
    }
}
