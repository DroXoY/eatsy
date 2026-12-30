<?php

declare(strict_types=1);

namespace App\Http\Requests\Api\V1\Tenant;

use Illuminate\Foundation\Http\FormRequest;

final class StoreMenuRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->tenant !== null;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $maxImageKb = (int) config('eatsy.max_menu_image_kb', 5120);

        return [
            'category_id' => ['required', 'integer', 'exists:menu_categories,id'],
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
            'price' => ['required', 'integer', 'min:500', 'max:10000000'],
            'stock' => ['required', 'integer', 'min:0', 'max:100000'],
            'unit' => ['nullable', 'string', 'max:20'],
            'prep_time_minutes' => ['nullable', 'integer', 'min:1', 'max:120'],
            'tag' => ['nullable', 'string', 'max:40'],
            'is_available' => ['nullable', 'boolean'],
            'image' => ['nullable', 'file', 'image', 'mimetypes:image/jpeg,image/png,image/webp', "max:{$maxImageKb}"],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'category_id.required' => 'Kategori menu wajib dipilih.',
            'category_id.exists' => 'Kategori menu tidak ditemukan.',
            'name.required' => 'Nama menu wajib diisi.',
            'price.min' => 'Harga menu minimal Rp500.',
            'stock.min' => 'Stok tidak boleh negatif.',
            'image.image' => 'Foto menu harus berupa file gambar yang valid (JPG, PNG, atau WebP).',
            'image.mimetypes' => 'Foto menu harus berformat JPG, PNG, atau WebP.',
            'image.max' => 'Ukuran foto menu maksimal 5 MB.',
        ];
    }
}
