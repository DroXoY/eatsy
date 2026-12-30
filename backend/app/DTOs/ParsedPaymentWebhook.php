<?php

declare(strict_types=1);

namespace App\DTOs;

use App\Enums\PaymentStatus;

final readonly class ParsedPaymentWebhook
{
    /**
     * @param  array<string, mixed>  $rawPayload
     */
    public function __construct(
        public string $externalReference,
        public PaymentStatus $status,
        public int $amount,
        public array $rawPayload,
    ) {}
}
