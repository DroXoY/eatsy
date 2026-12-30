<?php

declare(strict_types=1);

namespace App\Http\Requests\Api\V1\Checkout;

use App\Enums\OrderType;
use App\Enums\PickupMode;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class CheckoutRequest extends FormRequest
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
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.menu_id' => ['required', 'integer', 'min:1'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:50'],
            'items.*.notes' => ['nullable', 'string', 'max:200'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'items.required' => 'Keranjang belanja tidak boleh kosong.',
            'items.min' => 'Pilih minimal 1 menu untuk melanjutkan checkout.',
            'items.*.menu_id.required' => 'ID menu wajib disertakan.',
            'items.*.quantity.min' => 'Jumlah minimal setiap menu adalah 1.',
        ];
    }
}
