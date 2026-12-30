<?php

declare(strict_types=1);

namespace App\Http\Requests\Api\V1\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

final class StoreAdminTenantRequest extends FormRequest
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
            'owner_name' => ['required', 'string', 'max:120'],
            'owner_email' => ['required', 'email', 'max:150', 'unique:users,email'],
            'owner_username' => ['nullable', 'string', 'alpha_dash', 'max:60', 'unique:users,username'],
            'owner_phone' => ['nullable', 'string', 'max:25'],
            'owner_password' => ['required', 'string', 'min:6', 'max:100'],

            'name' => ['required', 'string', 'max:100'],
            'specialty' => ['nullable', 'string', 'max:120'],
            'initials' => ['nullable', 'string', 'max:4'],
            'badge_color' => ['nullable', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'open_time' => ['required', 'string', 'regex:/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/'],
            'close_time' => ['required', 'string', 'regex:/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/'],
            'default_prep_minutes' => ['sometimes', 'integer', 'min:1', 'max:120'],
            'commission_rate_bps' => ['required', 'integer', 'min:0', 'max:5000'],
            'is_open' => ['sometimes', 'boolean'],
            'is_active' => ['sometimes', 'boolean'],
            'bank_name' => ['nullable', 'string', 'max:60'],
            'bank_account_number' => ['nullable', 'string', 'max:50'],
            'bank_account_name' => ['nullable', 'string', 'max:120'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $openTime = $this->normalizeTime((string) $this->input('open_time', ''));
            $closeTime = $this->normalizeTime((string) $this->input('close_time', ''));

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
            'owner_name.required' => 'Nama pemilik stan wajib diisi.',
            'owner_email.required' => 'Email pemilik stan wajib diisi.',
            'owner_email.unique' => 'Email pemilik stan sudah terdaftar.',
            'owner_username.unique' => 'Username pemilik stan sudah digunakan.',
            'owner_password.required' => 'Kata sandi awal pemilik stan wajib diisi.',
            'owner_password.min' => 'Kata sandi minimal 6 karakter.',
            'name.required' => 'Nama stan tenant wajib diisi.',
            'open_time.required' => 'Jam buka wajib diisi.',
            'open_time.regex' => 'Format jam buka harus valid antara 00:00 hingga 23:59.',
            'close_time.required' => 'Jam tutup wajib diisi.',
            'close_time.regex' => 'Format jam tutup harus valid antara 00:00 hingga 23:59.',
            'commission_rate_bps.required' => 'Tarif komisi wajib diisi.',
            'commission_rate_bps.max' => 'Tarif komisi maksimal 50% (5000 bps).',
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
