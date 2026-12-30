<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\TenantOrderStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class TenantOrder extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'order_id',
        'tenant_id',
        'pickup_code',
        'status',
        'subtotal_amount',
        'commission_amount',
        'net_tenant_amount',
        'estimated_prep_minutes',
        'estimated_ready_at',
        'received_at',
        'cooking_at',
        'ready_at',
        'picked_up_at',
        'cancelled_at',
        'cancel_reason',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'status' => TenantOrderStatus::class,
            'subtotal_amount' => 'integer',
            'commission_amount' => 'integer',
            'net_tenant_amount' => 'integer',
            'estimated_prep_minutes' => 'integer',
            'estimated_ready_at' => 'datetime',
            'received_at' => 'datetime',
            'cooking_at' => 'datetime',
            'ready_at' => 'datetime',
            'picked_up_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Order, $this>
     */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    /**
     * @return BelongsTo<Tenant, $this>
     */
    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    /**
     * @return HasMany<TenantOrderItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(TenantOrderItem::class);
    }

    /**
     * @return HasMany<TenantWalletLedger, $this>
     */
    public function walletLedgers(): HasMany
    {
        return $this->hasMany(TenantWalletLedger::class);
    }

    /**
     * @return HasMany<StockMovement, $this>
     */
    public function stockMovements(): HasMany
    {
        return $this->hasMany(StockMovement::class);
    }

    /**
     * @return HasOne<Refund, $this>
     */
    public function refund(): HasOne
    {
        return $this->hasOne(Refund::class);
    }
}
