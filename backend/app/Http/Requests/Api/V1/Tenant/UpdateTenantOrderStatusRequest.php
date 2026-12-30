<?php

declare(strict_types=1);

namespace App\Http\Requests\Api\V1\Tenant;

use App\Enums\TenantOrderStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class UpdateTenantOrderStatusRequest extends FormRequest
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
            'status' => [
                'required',
                'string',
                Rule::in([
                    TenantOrderStatus::Cooking->value,
                    TenantOrderStatus::Ready->value,
                ]),
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'status.required' => 'Status dapur tujuan wajib diisi.',
            'status.in' => 'Status dapur tujuan tidak valid. Gunakan verifikasi kode ambil untuk menandai pesanan sudah diambil.',
        ];
    }
}
