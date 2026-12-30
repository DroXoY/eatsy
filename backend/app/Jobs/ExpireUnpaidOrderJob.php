<?php

declare(strict_types=1);

namespace App\Jobs;

use App\Enums\PaymentStatus;
use App\Services\OrderExpiryService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

final class ExpireUnpaidOrderJob implements ShouldQueue
{
    use Queueable;

    public function __construct(
        public readonly ?int $orderId = null,
    ) {
        $this->afterCommit();
    }

    public function handle(OrderExpiryService $orderExpiryService): void
    {
        if ($this->orderId !== null) {
            $orderExpiryService->expireOrFailOrder(
                orderId: $this->orderId,
                targetStatus: PaymentStatus::Expired,
                rawPayload: null,
                onlyIfPastDue: true,
            );

            return;
        }

        $orderExpiryService->expireAllOverdueOrders();
    }
}
