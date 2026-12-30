<?php

declare(strict_types=1);

namespace App\Http\Requests\Api\V1\Tenant;

use Illuminate\Foundation\Http\FormRequest;

final class UpdateMenuRequest extends FormRequest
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
            'category_id' => ['sometimes', 'integer', 'exists:menu_categories,id'],
            'name' => ['sometimes', 'string', 'max:120'],
            'description' => ['sometimes', 'nullable', 'string', 'max:500'],
            'price' => ['sometimes', 'integer', 'min:500', 'max:10000000'],
            'unit' => ['sometimes', 'string', 'max:20'],
            'prep_time_minutes' => ['sometimes', 'integer', 'min:1', 'max:120'],
            'tag' => ['sometimes', 'nullable', 'string', 'max:40'],
            'is_available' => ['sometimes', 'boolean'],
            'image' => ['sometimes', 'nullable', 'file', 'image', 'mimetypes:image/jpeg,image/png,image/webp', "max:{$maxImageKb}"],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'image.image' => 'Foto menu harus berupa file gambar yang valid (JPG, PNG, atau WebP).',
            'image.mimetypes' => 'Foto menu harus berformat JPG, PNG, atau WebP.',
            'image.max' => 'Ukuran foto menu maksimal 5 MB.',
        ];
    }
}
