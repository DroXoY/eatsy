<?php

declare(strict_types=1);

namespace App\Enums;

enum StockMovementReason: string
{
    case OrderReserved = 'order_reserved';
    case OrderExpired = 'order_expired';
    case OrderCancelled = 'order_cancelled';
    case ManualRestock = 'manual_restock';
    case ManualAdjust = 'manual_adjust';
}
