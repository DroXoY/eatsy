<?php

declare(strict_types=1);

namespace App\Http\Resources\Api\V1;

use App\Models\Refund;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Refund
 */
final class RefundResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'order_id' => $this->order_id,
            'order_code' => $this->whenLoaded('order', fn () => $this->order->order_code),
            'payment_status' => $this->whenLoaded('order', fn () => $this->order->payment_status->value),
            'customer' => $this->whenLoaded('order', function () {
                $customer = $this->order->user;

                return $customer !== null ? [
                    'id' => $customer->id,
                    'name' => $customer->name,
                    'nim' => $customer->nim,
                    'email' => $customer->email,
                ] : null;
            }),
            'tenant_order_id' => $this->tenant_order_id,
            'pickup_code' => $this->whenLoaded('tenantOrder', fn () => $this->tenantOrder->pickup_code),
            'tenant_order_status' => $this->whenLoaded('tenantOrder', fn () => $this->tenantOrder->status->value),
            'tenant' => $this->whenLoaded('tenantOrder', function () {
                $tenant = $this->tenantOrder->tenant;

                return $tenant !== null ? [
                    'id' => $tenant->id,
                    'name' => $tenant->name,
                    'initials' => $tenant->initials,
                    'badge_color' => $tenant->badge_color,
                ] : null;
            }),
            'items' => $this->whenLoaded(
                'tenantOrder',
                fn () => $this->tenantOrder->relationLoaded('items')
                    ? TenantOrderItemResource::collection($this->tenantOrder->items)->resolve($request)
                    : [],
            ),
            'requested_by_user_id' => $this->requested_by_user_id,
            'requester' => $this->whenLoaded('requester', fn () => $this->requester !== null ? [
                'id' => $this->requester->id,
                'name' => $this->requester->name,
                'role' => $this->requester->role->value,
            ] : null),
            'approved_by_user_id' => $this->approved_by_user_id,
            'approver' => $this->whenLoaded('approver', fn () => $this->approver !== null ? [
                'id' => $this->approver->id,
                'name' => $this->approver->name,
                'role' => $this->approver->role->value,
            ] : null),
            'amount' => $this->amount,
            'reason' => $this->reason,
            'status' => $this->status->value,
            'status_label' => $this->status->label(),
            'processed_at' => $this->processed_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
