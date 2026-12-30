<?php

declare(strict_types=1);

namespace App\Enums;

enum OrderType: string
{
    case SelfOrder = 'self_order';
    case PreOrder = 'pre_order';
}
