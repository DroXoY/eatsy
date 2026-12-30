<?php

declare(strict_types=1);

namespace App\Enums;

enum LedgerEntryType: string
{
    case EscrowCredit = 'escrow_credit';
    case CommissionDebit = 'commission_debit';
    case RefundDebit = 'refund_debit';
    case SettlementPayout = 'settlement_payout';

    public function label(): string
    {
        return match ($this) {
            self::EscrowCredit => 'Penjualan Escrow',
            self::CommissionDebit => 'Komisi Platform',
            self::RefundDebit => 'Potongan Refund',
            self::SettlementPayout => 'Pencairan Dana',
        };
    }
}
