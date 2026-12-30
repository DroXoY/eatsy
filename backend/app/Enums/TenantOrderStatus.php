<?php

declare(strict_types=1);

namespace App\Enums;

enum TenantOrderStatus: string
{
    case PendingPayment = 'pending_payment';
    case Received = 'received';
    case Cooking = 'cooking';
    case Ready = 'ready';
    case PickedUp = 'picked_up';
    case Cancelled = 'cancelled';

    public function canTransitionTo(self $next): bool
    {
        return match ($this) {
            self::Received => $next === self::Cooking,
            self::Cooking => $next === self::Ready,
            self::Ready => $next === self::PickedUp,
            default => false,
        };
    }

    public function nextKdsStatus(): ?self
    {
        return match ($this) {
            self::Received => self::Cooking,
            self::Cooking => self::Ready,
            self::Ready => self::PickedUp,
            default => null,
        };
    }

    public function isActiveInKds(): bool
    {
        return in_array($this, [self::Received, self::Cooking, self::Ready], true);
    }

    public function label(): string
    {
        return match ($this) {
            self::PendingPayment => 'Menunggu bayar',
            self::Received => 'Diterima',
            self::Cooking => 'Dimasak',
            self::Ready => 'Siap diambil',
            self::PickedUp => 'Sudah diambil',
            self::Cancelled => 'Dibatalkan',
        };
    }
}
