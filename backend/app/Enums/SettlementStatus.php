<?php

declare(strict_types=1);

namespace App\Enums;

enum SettlementStatus: string
{
    case Pending = 'pending';
    case Processing = 'processing';
    case Paid = 'paid';
    case Failed = 'failed';

    public function canTransitionTo(self $next): bool
    {
        return match ($this) {
            self::Pending => in_array($next, [self::Processing, self::Paid, self::Failed], true),
            self::Processing => in_array($next, [self::Paid, self::Failed], true),
            self::Paid, self::Failed => false,
        };
    }

    public function label(): string
    {
        return match ($this) {
            self::Pending => 'Menunggu diproses',
            self::Processing => 'Sedang ditransfer',
            self::Paid => 'Sudah dicairkan',
            self::Failed => 'Gagal ditransfer',
        };
    }
}
