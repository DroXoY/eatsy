<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\OrderOverallStatus;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderType;
use App\Enums\PickupMode;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Order extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'order_code',
        'user_id',
        'order_type',
        'table_number',
        'pickup_mode',
        'scheduled_pickup_at',
        'estimated_ready_at',
        'subtotal_amount',
        'service_fee_amount',
        'total_amount',
        'payment_status',
        'overall_status',
        'idempotency_key',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'order_type' => OrderType::class,
            'pickup_mode' => PickupMode::class,
            'scheduled_pickup_at' => 'datetime',
            'estimated_ready_at' => 'datetime',
            'subtotal_amount' => 'integer',
            'service_fee_amount' => 'integer',
            'total_amount' => 'integer',
            'payment_status' => OrderPaymentStatus::class,
            'overall_status' => OrderOverallStatus::class,
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return HasMany<TenantOrder, $this>
     */
    public function tenantOrders(): HasMany
    {
        return $this->hasMany(TenantOrder::class);
    }

    /**
     * @return HasMany<Payment, $this>
     */
    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    /**
     * @return HasOne<Payment, $this>
     */
    public function latestPayment(): HasOne
    {
        return $this->hasOne(Payment::class)->latestOfMany();
    }

    /**
     * @return HasMany<Refund, $this>
     */
    public function refunds(): HasMany
    {
        return $this->hasMany(Refund::class);
    }
}
