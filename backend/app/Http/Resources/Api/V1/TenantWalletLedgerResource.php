<?php

declare(strict_types=1);

namespace App\Http\Resources\Api\V1;

use App\Models\TenantWalletLedger;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin TenantWalletLedger
 */
final class TenantWalletLedgerResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'tenant_id' => $this->tenant_id,
            'tenant_order_id' => $this->tenant_order_id,
            'pickup_code' => $this->whenLoaded('tenantOrder', fn () => $this->tenantOrder?->pickup_code),
            'settlement_id' => $this->settlement_id,
            'settlement_code' => $this->whenLoaded('settlement', fn () => $this->settlement?->settlement_code),
            'refund_id' => $this->refund_id,
            'entry_type' => $this->entry_type->value,
            'entry_type_label' => $this->entry_type->label(),
            'amount' => $this->amount,
            'balance_after' => $this->balance_after,
            'description' => $this->description,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
