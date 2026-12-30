<?php

declare(strict_types=1);

namespace App\Enums;

enum OrderOverallStatus: string
{
    case PendingPayment = 'pending_payment';
    case InProgress = 'in_progress';
    case Ready = 'ready';
    case Completed = 'completed';
    case Cancelled = 'cancelled';
}
