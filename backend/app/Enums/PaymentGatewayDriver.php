<?php

declare(strict_types=1);

namespace App\Enums;

enum PaymentGatewayDriver: string
{
    case SimulatedQris = 'simulated_qris';
    case Midtrans = 'midtrans';
    case Xendit = 'xendit';
}
