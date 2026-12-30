<?php

declare(strict_types=1);

namespace App\Services\Payment;

use App\Contracts\PaymentGatewayInterface;
use App\DTOs\ParsedPaymentWebhook;
use App\DTOs\QrisChargeResult;
use App\Enums\PaymentGatewayDriver;
use App\Enums\PaymentStatus;
use App\Exceptions\DomainException;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Support\Str;

final class SimulatedQrisGateway implements PaymentGatewayInterface
{
    public function __construct(
        private readonly string $webhookSecret,
    ) {}

    public function driver(): PaymentGatewayDriver
    {
        return PaymentGatewayDriver::SimulatedQris;
    }

    public function createQrisCharge(string $orderCode, int $amount, CarbonInterface $expiresAt): QrisChargeResult
    {
        if ($amount <= 0) {
            throw new DomainException('Nominal tagihan QRIS harus lebih dari 0.', 422, 'INVALID_PAYMENT_AMOUNT');
        }

        $externalReference = 'SIM-QRIS-'.strtoupper(Str::random(12));
        $payloadWithoutCrc = $this->buildEmvCoPayload($orderCode, $externalReference, $amount);
        $crc = $this->crc16Ccitt($payloadWithoutCrc);

        return new QrisChargeResult(
            gateway: PaymentGatewayDriver::SimulatedQris,
            externalReference: $externalReference,
            qrisPayload: $payloadWithoutCrc.$crc,
            expiresAt: CarbonImmutable::instance($expiresAt),
        );
    }

    public function verifyWebhookSignature(string $rawBody, ?string $signature): bool
    {
        if ($signature === null || trim($signature) === '' || $this->webhookSecret === '') {
            return false;
        }

        $expected = $this->signWebhookPayload($rawBody);

        return hash_equals($expected, trim($signature));
    }

    public function signWebhookPayload(string $rawBody): string
    {
        return hash_hmac('sha256', $rawBody, $this->webhookSecret);
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function parseWebhook(array $payload): ParsedPaymentWebhook
    {
        $externalRef = isset($payload['external_reference']) ? trim((string) $payload['external_reference']) : '';
        $statusRaw = isset($payload['status']) ? strtolower(trim((string) $payload['status'])) : '';
        $amount = isset($payload['amount']) ? (int) $payload['amount'] : 0;

        $status = PaymentStatus::tryFrom($statusRaw);

        if ($externalRef === '' || $status === null || $status === PaymentStatus::Pending) {
            throw new DomainException(
                'Payload webhook pembayaran tidak valid.',
                400,
                'INVALID_WEBHOOK_PAYLOAD',
            );
        }

        return new ParsedPaymentWebhook(
            externalReference: $externalRef,
            status: $status,
            amount: $amount,
            rawPayload: $payload,
        );
    }

    private function buildEmvCoPayload(string $orderCode, string $externalRef, int $amount): string
    {
        $merchantInfo = $this->tlv('00', 'ID.CO.QRIS.WWW')
            .$this->tlv('01', '93600914EATSYUNDIKA')
            .$this->tlv('02', $externalRef);

        $additionalData = $this->tlv('01', $orderCode)
            .$this->tlv('05', $externalRef);

        return $this->tlv('00', '01')
            .$this->tlv('01', '12')
            .$this->tlv('26', $merchantInfo)
            .$this->tlv('52', '5812')
            .$this->tlv('53', '360')
            .$this->tlv('54', (string) $amount)
            .$this->tlv('58', 'ID')
            .$this->tlv('59', 'EATSY KANTIN UNDIKA')
            .$this->tlv('60', 'SURABAYA')
            .$this->tlv('62', $additionalData)
            .'6304';
    }

    private function tlv(string $tag, string $value): string
    {
        $length = str_pad((string) strlen($value), 2, '0', STR_PAD_LEFT);

        return $tag.$length.$value;
    }

    private function crc16Ccitt(string $data): string
    {
        $crc = 0xFFFF;
        $length = strlen($data);

        for ($i = 0; $i < $length; $i++) {
            $crc ^= ord($data[$i]) << 8;
            for ($bit = 0; $bit < 8; $bit++) {
                if (($crc & 0x8000) !== 0) {
                    $crc = (($crc << 1) ^ 0x1021) & 0xFFFF;
                } else {
                    $crc = ($crc << 1) & 0xFFFF;
                }
            }
        }

        return strtoupper(str_pad(dechex($crc), 4, '0', STR_PAD_LEFT));
    }
}
