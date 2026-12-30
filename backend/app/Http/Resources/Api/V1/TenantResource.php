<?php

declare(strict_types=1);

namespace App\Http\Resources\Api\V1;

use App\Models\Tenant;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Tenant
 */
final class TenantResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $user = $request->user();
        $canViewFinancials = $user !== null && (
            $user->isAdmin() || $user->id === $this->owner_user_id
        );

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
            'commission_rate_bps' => $this->when($canViewFinancials, $this->commission_rate_bps),
            'current_balance' => $this->when($canViewFinancials, $this->current_balance),
            'menus_count' => $this->whenCounted('menus'),
        ];
    }
}
