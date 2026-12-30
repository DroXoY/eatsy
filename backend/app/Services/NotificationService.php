<?php

declare(strict_types=1);

namespace App\Services;

use App\Exceptions\DomainException;
use App\Models\User;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Support\Collection;

final class NotificationService
{
    /**
     * @return array{notifications: Collection<int, DatabaseNotification>, unread_count: int}
     */
    public function listForUser(User $user, int $limit = 30): array
    {
        $notifications = $user->notifications()
            ->latest('created_at')
            ->limit(max(1, min($limit, 100)))
            ->get();

        $unreadCount = $user->unreadNotifications()->count();

        return [
            'notifications' => $notifications,
            'unread_count' => $unreadCount,
        ];
    }

    public function markAsRead(User $user, string $notificationId): DatabaseNotification
    {
        /** @var DatabaseNotification|null $notification */
        $notification = $user->notifications()
            ->whereKey($notificationId)
            ->first();

        if ($notification === null) {
            throw new DomainException(
                'Notifikasi tidak ditemukan.',
                404,
                'NOTIFICATION_NOT_FOUND',
            );
        }

        if ($notification->read_at === null) {
            $notification->markAsRead();
            $notification->refresh();
        }

        return $notification;
    }

    public function markAllAsRead(User $user): int
    {
        return (int) $user->unreadNotifications()->update([
            'read_at' => now(),
        ]);
    }
}
