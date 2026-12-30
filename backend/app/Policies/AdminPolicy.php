<?php

declare(strict_types=1);

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\User;

final class AdminPolicy
{
    public function viewOverview(User $user): bool
    {
        return $this->isActiveAdmin($user);
    }

    public function manageTenants(User $user): bool
    {
        return $this->isActiveAdmin($user);
    }

    public function manageSettlements(User $user): bool
    {
        return $this->isActiveAdmin($user);
    }

    public function manageRefunds(User $user): bool
    {
        return $this->isActiveAdmin($user);
    }

    private function isActiveAdmin(User $user): bool
    {
        return $user->role === UserRole::Admin && $user->is_active;
    }
}
