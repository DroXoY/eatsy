<?php

declare(strict_types=1);

namespace App\Http\Resources\Api\V1;

use App\Models\Order;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Order
 */
final class OrderResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'order_code' => $this->order_code,
            'order_type' => $this->order_type->value,
            'table_number' => $this->table_number,
            'pickup_mode' => $this->pickup_mode->value,
            'scheduled_pickup_at' => $this->scheduled_pickup_at?->toIso8601String(),
            'estimated_ready_at' => $this->estimated_ready_at?->toIso8601String(),
            'subtotal_amount' => $this->subtotal_amount,
            'service_fee_amount' => $this->service_fee_amount,
            'total_amount' => $this->total_amount,
            'payment_status' => $this->payment_status->value,
            'overall_status' => $this->overall_status->value,
            'customer' => $this->whenLoaded('user', fn () => $this->user !== null ? [
                'id' => $this->user->id,
                'name' => $this->user->name,
                'nim' => $this->user->nim,
                'email' => $this->user->email,
            ] : null),
            'payment' => $this->whenLoaded(
                'latestPayment',
                fn () => $this->latestPayment !== null
                    ? (new PaymentResource($this->latestPayment))->resolve($request)
                    : null,
            ),
            'tenant_orders' => TenantOrderResource::collection($this->whenLoaded('tenantOrders')),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
