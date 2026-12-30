<?php

declare(strict_types=1);

namespace App\Http\Resources\Api\V1;

use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Payment
 */
final class PaymentResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'gateway' => $this->gateway->value,
            'external_reference' => $this->external_reference,
            'qris_payload' => $this->qris_payload,
            'amount' => $this->amount,
            'status' => $this->status->value,
            'expires_at' => $this->expires_at->toIso8601String(),
            'paid_at' => $this->paid_at?->toIso8601String(),
            'can_simulate' => app()->environment(['local', 'staging', 'testing'])
                && $this->gateway->value === 'simulated_qris'
                && $this->status->value === 'pending',
        ];
    }
}
