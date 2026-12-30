<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Tenant extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'owner_user_id',
        'name',
        'slug',
        'specialty',
        'initials',
        'badge_color',
        'is_open',
        'is_active',
        'open_time',
        'close_time',
        'default_prep_minutes',
        'commission_rate_bps',
        'bank_name',
        'bank_account_number',
        'bank_account_name',
        'current_balance',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'is_open' => 'boolean',
            'is_active' => 'boolean',
            'default_prep_minutes' => 'integer',
            'commission_rate_bps' => 'integer',
            'current_balance' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_user_id');
    }

    /**
     * @return HasMany<Menu, $this>
     */
    public function menus(): HasMany
    {
        return $this->hasMany(Menu::class);
    }

    /**
     * @return HasMany<TenantOrder, $this>
     */
    public function tenantOrders(): HasMany
    {
        return $this->hasMany(TenantOrder::class);
    }

    /**
     * @return HasMany<TenantWalletLedger, $this>
     */
    public function walletLedgers(): HasMany
    {
        return $this->hasMany(TenantWalletLedger::class);
    }

    /**
     * @return HasMany<Settlement, $this>
     */
    public function settlements(): HasMany
    {
        return $this->hasMany(Settlement::class);
    }

    /**
     * @param  Builder<Tenant>  $query
     * @return Builder<Tenant>
     */
    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }
}
