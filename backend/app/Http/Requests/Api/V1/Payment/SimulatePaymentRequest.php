<?php

declare(strict_types=1);

namespace App\Http\Requests\Api\V1\Payment;

use App\Enums\PaymentStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class SimulatePaymentRequest extends FormRequest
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
            'outcome' => [
                'required',
                'string',
                Rule::in([
                    PaymentStatus::Paid->value,
                    PaymentStatus::Failed->value,
                    PaymentStatus::Expired->value,
                ]),
            ],
        ];
    }
}
