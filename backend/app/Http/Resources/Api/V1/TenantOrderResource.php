<?php

declare(strict_types=1);

namespace App\Http\Resources\Api\V1;

use App\Models\TenantOrder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin TenantOrder
 */
final class TenantOrderResource extends JsonResource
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
            'order_type' => $this->whenLoaded('order', fn () => $this->order->order_type->value),
            'table_number' => $this->whenLoaded('order', fn () => $this->order->table_number),
            'pickup_mode' => $this->whenLoaded('order', fn () => $this->order->pickup_mode->value),
            'scheduled_pickup_at' => $this->whenLoaded('order', fn () => $this->order->scheduled_pickup_at?->toIso8601String()),
            'customer' => $this->whenLoaded('order', function () {
                $customer = $this->order->user;

                return $customer !== null ? [
                    'id' => $customer->id,
                    'name' => $customer->name,
                    'nim' => $customer->nim,
                ] : null;
            }),
            'tenant_id' => $this->tenant_id,
            'tenant' => $this->whenLoaded('tenant', fn () => [
                'id' => $this->tenant->id,
                'name' => $this->tenant->name,
                'slug' => $this->tenant->slug,
                'initials' => $this->tenant->initials,
                'badge_color' => $this->tenant->badge_color,
            ]),
            'pickup_code' => $this->pickup_code,
            'status' => $this->status->value,
            'status_label' => $this->status->label(),
            'next_status' => $this->status->nextKdsStatus()?->value,
            'subtotal_amount' => $this->subtotal_amount,
            'commission_amount' => $this->commission_amount,
            'net_tenant_amount' => $this->net_tenant_amount,
            'estimated_prep_minutes' => $this->estimated_prep_minutes,
            'estimated_ready_at' => $this->estimated_ready_at?->toIso8601String(),
            'received_at' => $this->received_at?->toIso8601String(),
            'cooking_at' => $this->cooking_at?->toIso8601String(),
            'ready_at' => $this->ready_at?->toIso8601String(),
            'picked_up_at' => $this->picked_up_at?->toIso8601String(),
            'cancelled_at' => $this->cancelled_at?->toIso8601String(),
            'cancel_reason' => $this->cancel_reason,
            'refund' => $this->whenLoaded(
                'refund',
                fn () => $this->refund !== null
                    ? (new RefundResource($this->refund))->resolve($request)
                    : null,
            ),
            'items' => TenantOrderItemResource::collection($this->whenLoaded('items')),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
