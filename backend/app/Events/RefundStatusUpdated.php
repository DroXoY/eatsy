<?php

declare(strict_types=1);

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

final class RefundStatusUpdated implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public bool $afterCommit = true;

    public function __construct(
        public readonly int $refundId,
        public readonly int $orderId,
        public readonly string $orderCode,
        public readonly int $tenantOrderId,
        public readonly int $tenantId,
        public readonly string $tenantName,
        public readonly string $pickupCode,
        public readonly int $amount,
        public readonly string $status,
        public readonly string $statusLabel,
        public readonly string $reason,
        public readonly string $paymentStatus,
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
            new PrivateChannel('admin.monitoring'),
        ];
    }

    public function broadcastAs(): string
    {
        return 'refund.status.updated';
    }

    /**
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        return [
            'refund_id' => $this->refundId,
            'order_id' => $this->orderId,
            'order_code' => $this->orderCode,
            'tenant_order_id' => $this->tenantOrderId,
            'tenant_id' => $this->tenantId,
            'tenant_name' => $this->tenantName,
            'pickup_code' => $this->pickupCode,
            'amount' => $this->amount,
            'status' => $this->status,
            'status_label' => $this->statusLabel,
            'reason' => $this->reason,
            'payment_status' => $this->paymentStatus,
            'overall_status' => $this->overallStatus,
            'updated_at' => $this->updatedAt,
        ];
    }
}
