<?php

declare(strict_types=1);

namespace App\DTOs;

use App\Enums\PaymentGatewayDriver;
use Carbon\CarbonImmutable;

final readonly class QrisChargeResult
{
    public function __construct(
        public PaymentGatewayDriver $gateway,
        public string $externalReference,
        public string $qrisPayload,
        public CarbonImmutable $expiresAt,
    ) {}
}
