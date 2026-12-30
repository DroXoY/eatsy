<?php

declare(strict_types=1);

namespace App\Http\Resources\Api\V1;

use App\Models\Settlement;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Settlement
 */
final class SettlementResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'tenant_id' => $this->tenant_id,
            'tenant' => $this->whenLoaded('tenant', fn () => [
                'id' => $this->tenant->id,
                'name' => $this->tenant->name,
                'initials' => $this->tenant->initials,
                'badge_color' => $this->tenant->badge_color,
                'bank_name' => $this->tenant->bank_name,
                'bank_account_number' => $this->tenant->bank_account_number,
                'bank_account_name' => $this->tenant->bank_account_name,
                'current_balance' => $this->tenant->current_balance,
            ]),
            'settlement_code' => $this->settlement_code,
            'period_start' => $this->period_start->format('Y-m-d'),
            'period_end' => $this->period_end->format('Y-m-d'),
            'gross_amount' => $this->gross_amount,
            'commission_amount' => $this->commission_amount,
            'refund_deduction_amount' => $this->refund_deduction_amount,
            'net_payout_amount' => $this->net_payout_amount,
            'status' => $this->status->value,
            'status_label' => $this->status->label(),
            'proof_reference' => $this->proof_reference,
            'approver' => $this->whenLoaded('approver', fn () => $this->approver !== null ? [
                'id' => $this->approver->id,
                'name' => $this->approver->name,
            ] : null),
            'paid_at' => $this->paid_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
