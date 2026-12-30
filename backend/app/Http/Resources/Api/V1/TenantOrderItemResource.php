<?php

declare(strict_types=1);

namespace App\Http\Resources\Api\V1;

use App\Models\TenantOrderItem;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin TenantOrderItem
 */
final class TenantOrderItemResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'menu_id' => $this->menu_id,
            'menu_name' => $this->menu_name_snapshot,
            'unit_price' => $this->unit_price_snapshot,
            'quantity' => $this->quantity,
            'line_total' => $this->line_total,
            'notes' => $this->notes,
        ];
    }
}
