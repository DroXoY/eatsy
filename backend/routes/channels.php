<?php

declare(strict_types=1);

use App\Models\Order;
use App\Models\User;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('tenant.{tenantId}', function (User $user, int $tenantId): bool {
    return $user->isTenantOwner()
        && $user->tenant !== null
        && $user->tenant->is_active
        && $user->tenant->id === $tenantId;
});

Broadcast::channel('order.{orderId}', function (User $user, int $orderId): bool {
    if ($user->isAdmin()) {
        return true;
    }

    $order = Order::query()->select(['id', 'user_id'])->find($orderId);

    return $order !== null && $order->user_id === $user->id;
});

Broadcast::channel('admin.monitoring', function (User $user): bool {
    return $user->isAdmin() && $user->is_active;
});
