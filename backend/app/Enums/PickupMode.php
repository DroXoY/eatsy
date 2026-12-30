<?php

declare(strict_types=1);

namespace App\Enums;

enum PickupMode: string
{
    case Asap = 'asap';
    case Scheduled = 'scheduled';
}
