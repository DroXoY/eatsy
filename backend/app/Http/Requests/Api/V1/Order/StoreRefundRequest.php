<?php

declare(strict_types=1);

namespace App\Http\Requests\Api\V1\Order;

use App\Models\TenantOrder;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

final class StoreRefundRequest extends FormRequest
{
    public function authorize(): bool
    {
        $tenantOrder = $this->route('tenantOrder');
        if (! $tenantOrder instanceof TenantOrder) {
            return false;
        }

        $tenantOrder->loadMissing('order');

        return Gate::forUser($this->user())->allows('requestRefund', $tenantOrder);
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
