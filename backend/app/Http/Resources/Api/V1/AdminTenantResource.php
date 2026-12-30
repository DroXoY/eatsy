<?php

declare(strict_types=1);

namespace App\Http\Resources\Api\V1;

use App\Models\Tenant;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Tenant
 */
final class AdminTenantResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'specialty' => $this->specialty,
            'initials' => $this->initials,
            'badge_color' => $this->badge_color,
            'is_open' => $this->is_open,
            'is_active' => $this->is_active,
            'open_time' => $this->open_time,
            'close_time' => $this->close_time,
            'default_prep_minutes' => $this->default_prep_minutes,
            'commission_rate_bps' => $this->commission_rate_bps,
            'current_balance' => $this->current_balance,
            'bank_name' => $this->bank_name,
            'bank_account_number' => $this->bank_account_number,
            'bank_account_name' => $this->bank_account_name,
            'menus_count' => $this->whenCounted('menus'),
            'tenant_orders_count' => $this->whenCounted('tenantOrders'),
            'owner' => $this->whenLoaded('owner', fn () => $this->owner !== null ? [
                'id' => $this->owner->id,
                'name' => $this->owner->name,
                'email' => $this->owner->email,
                'username' => $this->owner->username,
                'phone' => $this->owner->phone,
                'is_active' => $this->owner->is_active,
            ] : null),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
