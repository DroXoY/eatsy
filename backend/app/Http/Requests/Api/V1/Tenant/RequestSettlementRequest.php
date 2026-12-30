<?php

declare(strict_types=1);

namespace App\Http\Requests\Api\V1\Tenant;

use Illuminate\Foundation\Http\FormRequest;

final class RequestSettlementRequest extends FormRequest
{
    public function authorize(): bool
    {
        $tenant = $this->user()?->tenant;

        return $tenant !== null && $tenant->is_active;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'period_start' => ['nullable', 'date_format:Y-m-d'],
            'period_end' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:period_start'],
            'net_payout_amount' => ['nullable', 'integer', 'min:1'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'period_start.date_format' => 'Format tanggal awal periode harus YYYY-MM-DD.',
            'period_end.date_format' => 'Format tanggal akhir periode harus YYYY-MM-DD.',
            'period_end.after_or_equal' => 'Tanggal akhir periode tidak boleh lebih awal dari tanggal awal.',
            'net_payout_amount.integer' => 'Nominal pencairan dana harus berupa angka bulat Rupiah.',
            'net_payout_amount.min' => 'Nominal pencairan dana minimal Rp1.',
        ];
    }
}
