<?php

declare(strict_types=1);

namespace App\Http\Requests\Api\V1\Tenant;

use App\Models\TenantOrder;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

final class CancelTenantOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        $tenantOrder = $this->route('tenantOrder');

        return $tenantOrder instanceof TenantOrder
            && Gate::forUser($this->user())->allows('cancel', $tenantOrder);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'reason' => ['required', 'string', 'min:5', 'max:255'],
        ];
    }
}
