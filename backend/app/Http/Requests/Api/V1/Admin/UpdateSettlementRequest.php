<?php

declare(strict_types=1);

namespace App\Http\Requests\Api\V1\Admin;

use App\Enums\SettlementStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class UpdateSettlementRequest extends FormRequest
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
                    SettlementStatus::Processing->value,
                    SettlementStatus::Paid->value,
                    SettlementStatus::Failed->value,
                ]),
            ],
            'proof_reference' => ['nullable', 'string', 'max:255'],
        ];
    }
}
