<?php

declare(strict_types=1);

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\Menu;
use App\Models\User;

final class TenantMenuPolicy
{
    public function viewAny(User $user): bool
    {
        return $this->hasActiveTenant($user);
    }

    public function create(User $user): bool
    {
        return $this->hasActiveTenant($user);
    }

    public function update(User $user, Menu $menu): bool
    {
        return $this->ownsMenu($user, $menu);
    }

    public function delete(User $user, Menu $menu): bool
    {
        return $this->ownsMenu($user, $menu);
    }

    public function updateStock(User $user, Menu $menu): bool
    {
        return $this->ownsMenu($user, $menu);
    }

    private function hasActiveTenant(User $user): bool
    {
        return $user->role === UserRole::TenantOwner
            && $user->tenant !== null
            && $user->tenant->is_active;
    }

    private function ownsMenu(User $user, Menu $menu): bool
    {
        return $this->hasActiveTenant($user)
            && $user->tenant?->id === $menu->tenant_id;
    }
}
