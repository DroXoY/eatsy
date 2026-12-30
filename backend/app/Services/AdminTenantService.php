<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\UserRole;
use App\Events\MenuStockUpdated;
use App\Events\OrderActivityLogged;
use App\Models\Tenant;
use App\Models\User;
use App\Support\SafeBroadcast;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

final class AdminTenantService
{
    /**
     * @return Collection<int, Tenant>
     */
    public function listTenants(?string $search = null, ?bool $isActive = null): Collection
    {
        $query = Tenant::query()
            ->with('owner')
            ->withCount(['menus', 'tenantOrders'])
            ->orderBy('id');

        if ($isActive !== null) {
            $query->where('is_active', $isActive);
        }

        $keyword = $search !== null ? trim($search) : '';
        if ($keyword !== '') {
            $query->where(function ($sub) use ($keyword): void {
                $sub->where('name', 'like', "%{$keyword}%")
                    ->orWhere('specialty', 'like', "%{$keyword}%")
                    ->orWhereHas('owner', fn ($oq) => $oq
                        ->where('name', 'like', "%{$keyword}%")
                        ->orWhere('email', 'like', "%{$keyword}%"));
            });
        }

        return $query->get();
    }

    /**
     * Mendaftarkan akun pemilik stan (tenant_owner) beserta profil stan tenant dalam 1 transaksi atomik.
     *
     * @param  array<string, mixed>  $data
     */
    public function createTenant(array $data): Tenant
    {
        return DB::transaction(function () use ($data): Tenant {
            $owner = User::query()->create([
                'name' => trim((string) $data['owner_name']),
                'role' => UserRole::TenantOwner,
                'email' => strtolower(trim((string) $data['owner_email'])),
                'username' => isset($data['owner_username']) && trim((string) $data['owner_username']) !== ''
                    ? strtolower(trim((string) $data['owner_username']))
                    : null,
                'phone' => isset($data['owner_phone']) && trim((string) $data['owner_phone']) !== ''
                    ? trim((string) $data['owner_phone'])
                    : null,
                'password' => (string) $data['owner_password'],
                'is_active' => true,
            ]);

            $tenantName = trim((string) $data['name']);
            $slug = $this->generateUniqueSlug($tenantName);
            $initials = isset($data['initials']) && trim((string) $data['initials']) !== ''
                ? strtoupper(substr(trim((string) $data['initials']), 0, 4))
                : $this->deriveInitials($tenantName);

            $tenant = Tenant::query()->create([
                'owner_user_id' => $owner->id,
                'name' => $tenantName,
                'slug' => $slug,
                'specialty' => isset($data['specialty']) && trim((string) $data['specialty']) !== ''
                    ? trim((string) $data['specialty'])
                    : null,
                'initials' => $initials,
                'badge_color' => isset($data['badge_color']) && trim((string) $data['badge_color']) !== ''
                    ? trim((string) $data['badge_color'])
                    : '#ffede6',
                'is_open' => (bool) ($data['is_open'] ?? true),
                'is_active' => (bool) ($data['is_active'] ?? true),
                'open_time' => $this->normalizeTime((string) ($data['open_time'] ?? '08:00:00')),
                'close_time' => $this->normalizeTime((string) ($data['close_time'] ?? '16:00:00')),
                'default_prep_minutes' => (int) ($data['default_prep_minutes'] ?? config('eatsy.default_prep_minutes', 10)),
                'commission_rate_bps' => (int) ($data['commission_rate_bps'] ?? 500),
                'bank_name' => isset($data['bank_name']) && trim((string) $data['bank_name']) !== ''
                    ? trim((string) $data['bank_name'])
                    : null,
                'bank_account_number' => isset($data['bank_account_number']) && trim((string) $data['bank_account_number']) !== ''
                    ? trim((string) $data['bank_account_number'])
                    : null,
                'bank_account_name' => isset($data['bank_account_name']) && trim((string) $data['bank_account_name']) !== ''
                    ? trim((string) $data['bank_account_name'])
                    : null,
                'current_balance' => 0,
            ]);

            $catalogEvent = new MenuStockUpdated(
                menuId: null,
                tenantId: $tenant->id,
                stock: null,
                isAvailable: null,
                tenantIsOpen: (bool) $tenant->is_open,
                reason: 'tenant_created',
            );

            $adminEvent = new OrderActivityLogged(
                activityType: 'tenant_created',
                orderCode: null,
                tenantName: $tenant->name,
                status: $tenant->is_active ? 'active' : 'inactive',
                totalAmount: null,
                timestamp: now()->toIso8601String(),
            );

            DB::afterCommit(function () use ($catalogEvent, $adminEvent): void {
                SafeBroadcast::dispatch($catalogEvent);
                SafeBroadcast::dispatch($adminEvent);
            });

            return $tenant->load('owner')->loadCount(['menus', 'tenantOrders']);
        });
    }

    /**
     * Memperbarui profil stan, jam operasional, komisi, dan status aktif/buka stan.
     *
     * @param  array<string, mixed>  $data
     */
    public function updateTenant(Tenant $tenant, array $data): Tenant
    {
        return DB::transaction(function () use ($tenant, $data): Tenant {
            /** @var Tenant $locked */
            $locked = Tenant::query()
                ->whereKey($tenant->id)
                ->lockForUpdate()
                ->firstOrFail();

            if (array_key_exists('name', $data)) {
                $locked->name = trim((string) $data['name']);
            }
            if (array_key_exists('specialty', $data)) {
                $val = trim((string) ($data['specialty'] ?? ''));
                $locked->specialty = $val !== '' ? $val : null;
            }
            if (array_key_exists('initials', $data)) {
                $val = strtoupper(substr(trim((string) $data['initials']), 0, 4));
                if ($val !== '') {
                    $locked->initials = $val;
                }
            }
            if (array_key_exists('badge_color', $data) && $data['badge_color'] !== null) {
                $locked->badge_color = trim((string) $data['badge_color']);
            }
            if (array_key_exists('open_time', $data)) {
                $locked->open_time = $this->normalizeTime((string) $data['open_time']);
            }
            if (array_key_exists('close_time', $data)) {
                $locked->close_time = $this->normalizeTime((string) $data['close_time']);
            }
            if (array_key_exists('default_prep_minutes', $data)) {
                $locked->default_prep_minutes = (int) $data['default_prep_minutes'];
            }
            if (array_key_exists('commission_rate_bps', $data)) {
                $locked->commission_rate_bps = (int) $data['commission_rate_bps'];
            }
            if (array_key_exists('is_open', $data)) {
                $locked->is_open = (bool) $data['is_open'];
            }
            $wasActive = (bool) $locked->is_active;

            if (array_key_exists('is_active', $data)) {
                $locked->is_active = (bool) $data['is_active'];
            }
            if (array_key_exists('bank_name', $data)) {
                $val = trim((string) ($data['bank_name'] ?? ''));
                $locked->bank_name = $val !== '' ? $val : null;
            }
            if (array_key_exists('bank_account_number', $data)) {
                $val = trim((string) ($data['bank_account_number'] ?? ''));
                $locked->bank_account_number = $val !== '' ? $val : null;
            }
            if (array_key_exists('bank_account_name', $data)) {
                $val = trim((string) ($data['bank_account_name'] ?? ''));
                $locked->bank_account_name = $val !== '' ? $val : null;
            }

            $locked->save();

            // Cabut token aktif pemilik stan ketika tenant dinonaktifkan oleh admin
            if ($wasActive && ! $locked->is_active) {
                $locked->owner?->tokens()->delete();
            }

            $catalogEvent = new MenuStockUpdated(
                menuId: null,
                tenantId: $locked->id,
                stock: null,
                isAvailable: null,
                tenantIsOpen: (bool) ($locked->is_active && $locked->is_open),
                reason: 'tenant_updated',
            );

            $adminEvent = new OrderActivityLogged(
                activityType: 'tenant_updated',
                orderCode: null,
                tenantName: $locked->name,
                status: $locked->is_active ? 'active' : 'inactive',
                totalAmount: null,
                timestamp: now()->toIso8601String(),
            );

            DB::afterCommit(function () use ($catalogEvent, $adminEvent): void {
                SafeBroadcast::dispatch($catalogEvent);
                SafeBroadcast::dispatch($adminEvent);
            });

            return $locked->refresh()->load('owner')->loadCount(['menus', 'tenantOrders']);
        });
    }

    private function generateUniqueSlug(string $name): string
    {
        $base = Str::slug($name);
        if ($base === '') {
            $base = 'stan-kantin';
        }

        $candidate = $base;
        $counter = 2;
        while (Tenant::query()->where('slug', $candidate)->exists()) {
            $candidate = "{$base}-{$counter}";
            $counter++;
        }

        return $candidate;
    }

    private function deriveInitials(string $name): string
    {
        $words = preg_split('/\s+/', trim($name)) ?: [];
        $initials = '';
        foreach ($words as $word) {
            if ($word !== '') {
                $initials .= strtoupper(substr($word, 0, 1));
            }
            if (strlen($initials) >= 2) {
                break;
            }
        }

        return $initials !== '' ? $initials : 'ST';
    }

    private function normalizeTime(string $time): string
    {
        $clean = trim($time);
        if (strlen($clean) === 5) {
            return $clean.':00';
        }

        return $clean;
    }
}
