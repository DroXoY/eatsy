<?php

declare(strict_types=1);

namespace App\Enums;

enum RefundStatus: string
{
    case Requested = 'requested';
    case Approved = 'approved';
    case Processed = 'processed';
    case Rejected = 'rejected';

    public function canTransitionTo(self $next): bool
    {
        return match ($this) {
            self::Requested => in_array($next, [self::Approved, self::Rejected], true),
            self::Approved => $next === self::Processed,
            self::Processed, self::Rejected => false,
        };
    }

    public function label(): string
    {
        return match ($this) {
            self::Requested => 'Diajukan',
            self::Approved => 'Disetujui',
            self::Processed => 'Dana Dikembalikan',
            self::Rejected => 'Ditolak',
        };
    }
}
