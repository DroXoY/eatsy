<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\SettlementStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Settlement extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'tenant_id',
        'settlement_code',
        'period_start',
        'period_end',
        'gross_amount',
        'commission_amount',
        'refund_deduction_amount',
        'net_payout_amount',
        'status',
        'proof_reference',
        'approved_by',
        'paid_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'period_start' => 'date',
            'period_end' => 'date',
            'gross_amount' => 'integer',
            'commission_amount' => 'integer',
            'refund_deduction_amount' => 'integer',
            'net_payout_amount' => 'integer',
            'status' => SettlementStatus::class,
            'paid_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Tenant, $this>
     */
    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    /**
     * @return HasMany<TenantWalletLedger, $this>
     */
    public function walletLedgers(): HasMany
    {
        return $this->hasMany(TenantWalletLedger::class);
    }
}
