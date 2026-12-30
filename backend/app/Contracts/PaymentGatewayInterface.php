<?php

declare(strict_types=1);

namespace App\Contracts;

use App\DTOs\ParsedPaymentWebhook;
use App\DTOs\QrisChargeResult;
use App\Enums\PaymentGatewayDriver;
use Carbon\CarbonInterface;

interface PaymentGatewayInterface
{
    public function driver(): PaymentGatewayDriver;

    public function createQrisCharge(string $orderCode, int $amount, CarbonInterface $expiresAt): QrisChargeResult;

    public function verifyWebhookSignature(string $rawBody, ?string $signature): bool;

    public function signWebhookPayload(string $rawBody): string;

    /**
     * @param  array<string, mixed>  $payload
     */
    public function parseWebhook(array $payload): ParsedPaymentWebhook;
}
