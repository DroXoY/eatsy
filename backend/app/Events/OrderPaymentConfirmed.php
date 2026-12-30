<?php

declare(strict_types=1);

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

final class OrderPaymentConfirmed implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public bool $afterCommit = true;

    public function __construct(
        public readonly int $orderId,
        public readonly string $orderCode,
        public readonly string $paymentStatus,
        public readonly string $overallStatus,
        public readonly ?string $paidAt,
    ) {}

    /**
     * @return array<int, PrivateChannel>
     */
    public function broadcastOn(): array
    {
        return [
            new PrivateChannel('order.'.$this->orderId),
        ];
    }

    public function broadcastAs(): string
    {
        return 'order.payment.confirmed';
    }

    /**
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        return [
            'order_id' => $this->orderId,
            'order_code' => $this->orderCode,
            'payment_status' => $this->paymentStatus,
            'overall_status' => $this->overallStatus,
            'paid_at' => $this->paidAt,
        ];
    }
}
