<?php

declare(strict_types=1);

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\TenantOrder;
use App\Models\User;

final class TenantOrderPolicy
{
    public function viewAny(User $user): bool
    {
        return $this->hasActiveTenant($user);
    }

    public function view(User $user, TenantOrder $tenantOrder): bool
    {
        return $this->ownsOrder($user, $tenantOrder);
    }

    public function updateStatus(User $user, TenantOrder $tenantOrder): bool
    {
        return $this->ownsOrder($user, $tenantOrder);
    }

    public function verifyPickup(User $user, TenantOrder $tenantOrder): bool
    {
        return $this->ownsOrder($user, $tenantOrder);
    }

    public function cancel(User $user, TenantOrder $tenantOrder): bool
    {
        return $this->ownsOrder($user, $tenantOrder);
    }

    public function requestRefund(User $user, TenantOrder $tenantOrder): bool
    {
        return $user->role === UserRole::Student
            && $user->is_active
            && $tenantOrder->order?->user_id === $user->id;
    }

    private function hasActiveTenant(User $user): bool
    {
        return $user->role === UserRole::TenantOwner
            && $user->tenant !== null
            && $user->tenant->is_active;
    }

    private function ownsOrder(User $user, TenantOrder $tenantOrder): bool
    {
        return $this->hasActiveTenant($user)
            && $user->tenant?->id === $tenantOrder->tenant_id;
    }
}
