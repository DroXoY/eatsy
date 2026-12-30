<?php

declare(strict_types=1);

namespace App\Http\Requests\Api\V1\Cart;

use App\Enums\OrderType;
use App\Enums\PickupMode;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class EstimateCartRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'order_type' => ['sometimes', 'string', Rule::in(array_column(OrderType::cases(), 'value'))],
            'table_number' => ['nullable', 'string', 'max:20'],
            'pickup_mode' => ['sometimes', 'string', Rule::in(array_column(PickupMode::cases(), 'value'))],
            'scheduled_pickup_at' => ['nullable', 'date'],
            'items' => ['required', 'array'],
            'items.*.menu_id' => ['required', 'integer', 'min:1'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:99'],
        ];
    }
}
