<?php

declare(strict_types=1);

namespace App\Notifications;

use App\Enums\TenantOrderStatus;
use App\Models\Order;
use App\Models\TenantOrder;
use Illuminate\Notifications\Notification;

final class OrderReadyNotification extends Notification
{
    public function __construct(
        private readonly Order $order,
        private readonly TenantOrder $tenantOrder,
        private readonly string $tenantName,
    ) {}

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /**
     * @return array<string, mixed>
     */
    public function toDatabase(object $notifiable): array
    {
        $status = TenantOrderStatus::Ready;

        return [
            'kind' => 'order_ready',
            'title' => "Pesanan {$this->tenantName} siap diambil!",
            'body' => "Tunjukkan kode {$this->tenantOrder->pickup_code} di konter {$this->tenantName} untuk mengambil pesananmu.",
            'order_id' => $this->order->id,
            'order_code' => $this->order->order_code,
            'tenant_order_id' => $this->tenantOrder->id,
            'tenant_id' => $this->tenantOrder->tenant_id,
            'tenant_name' => $this->tenantName,
            'pickup_code' => $this->tenantOrder->pickup_code,
            'status' => $status->value,
            'status_label' => $status->label(),
        ];
    }
}
