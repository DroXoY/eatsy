<?php

declare(strict_types=1);

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

final class TenantOrderCancelled implements ShouldBroadcastNow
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
        public readonly string $cancelReason,
        public readonly string $overallStatus,
        public readonly string $paymentStatus,
        public readonly string $cancelledAt,
    ) {}

    /**
     * @return array<int, PrivateChannel>
     */
    public function broadcastOn(): array
    {
        return [
            new PrivateChannel('tenant.'.$this->tenantId),
            new PrivateChannel('order.'.$this->orderId),
        ];
    }

    public function broadcastAs(): string
    {
        return 'tenant.order.cancelled';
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
            'cancel_reason' => $this->cancelReason,
            'overall_status' => $this->overallStatus,
            'payment_status' => $this->paymentStatus,
            'cancelled_at' => $this->cancelledAt,
        ];
    }
}
