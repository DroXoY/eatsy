<?php

declare(strict_types=1);

namespace App\Http\Requests\Api\V1\Admin;

use App\Models\Tenant;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

final class UpdateAdminTenantRequest extends FormRequest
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
            'name' => ['sometimes', 'string', 'max:100'],
            'specialty' => ['sometimes', 'nullable', 'string', 'max:120'],
            'initials' => ['sometimes', 'string', 'max:4'],
            'badge_color' => ['sometimes', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'open_time' => ['sometimes', 'string', 'regex:/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/'],
            'close_time' => ['sometimes', 'string', 'regex:/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/'],
            'default_prep_minutes' => ['sometimes', 'integer', 'min:1', 'max:120'],
            'commission_rate_bps' => ['sometimes', 'integer', 'min:0', 'max:5000'],
            'is_open' => ['sometimes', 'boolean'],
            'is_active' => ['sometimes', 'boolean'],
            'bank_name' => ['sometimes', 'nullable', 'string', 'max:60'],
            'bank_account_number' => ['sometimes', 'nullable', 'string', 'max:50'],
            'bank_account_name' => ['sometimes', 'nullable', 'string', 'max:120'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            /** @var Tenant|null $tenant */
            $tenant = $this->route('tenant');
            $openRaw = $this->has('open_time')
                ? (string) $this->input('open_time')
                : (string) ($tenant?->open_time ?? '');
            $closeRaw = $this->has('close_time')
                ? (string) $this->input('close_time')
                : (string) ($tenant?->close_time ?? '');

            $openTime = $this->normalizeTime($openRaw);
            $closeTime = $this->normalizeTime($closeRaw);

            if ($openTime !== '' && $closeTime !== '' && $closeTime <= $openTime) {
                $validator->errors()->add('close_time', 'Jam tutup harus lebih lambat daripada jam buka.');
            }
        });
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'open_time.regex' => 'Format jam buka harus valid antara 00:00 hingga 23:59.',
            'close_time.regex' => 'Format jam tutup harus valid antara 00:00 hingga 23:59.',
        ];
    }

    private function normalizeTime(string $value): string
    {
        $clean = trim($value);
        if (strlen($clean) === 5) {
            return $clean.':00';
        }

        return $clean;
    }
}
