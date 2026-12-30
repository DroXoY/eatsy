<?php

declare(strict_types=1);

namespace Tests\Feature\Api\V1;

use App\Events\OrderActivityLogged;
use App\Models\Menu;
use App\Models\Tenant;
use App\Models\User;
use Database\Seeders\InitialDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

final class AdminPanelTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(InitialDataSeeder::class);
    }

    public function test_admin_endpoints_enforce_role_authorization(): void
    {
        $student = User::query()->where('username', 'mhs1')->firstOrFail();
        $tenantOwner = User::query()->where('email', 'rini@tenant.com')->firstOrFail();
        $tenant = $tenantOwner->tenant;

        // Tanpa login -> 401
        $this->getJson('/api/v1/admin/overview')->assertUnauthorized();
        $this->getJson('/api/v1/admin/tenants')->assertUnauthorized();

        // Mahasiswa -> 403
        $this->actingAs($student, 'sanctum')->getJson('/api/v1/admin/overview')->assertForbidden();
        $this->actingAs($student, 'sanctum')->getJson('/api/v1/admin/tenants')->assertForbidden();

        // Tenant owner -> 403
        $this->actingAs($tenantOwner, 'sanctum')->getJson('/api/v1/admin/overview')->assertForbidden();
        $this->actingAs($tenantOwner, 'sanctum')
            ->patchJson("/api/v1/admin/tenants/{$tenant->id}", ['commission_rate_bps' => 100])
            ->assertForbidden();
    }

    public function test_admin_can_create_update_and_deactivate_tenants_affecting_public_catalog(): void
    {
        $admin = User::query()->where('email', 'admin@eatsy.id')->firstOrFail();

        Event::fake([OrderActivityLogged::class]);

        // 1. Tambah tenant baru + akun pemilik dalam 1 transaksi
        $createRes = $this->actingAs($admin, 'sanctum')
            ->postJson('/api/v1/admin/tenants', [
                'owner_name' => 'Bu Wati',
                'owner_email' => 'wati@tenant.com',
                'owner_username' => 'wati',
                'owner_phone' => '08123456789',
                'owner_password' => 'rahasia123',
                'name' => 'Warung Bakso Bu Wati',
                'specialty' => 'Bakso & soto',
                'initials' => 'BW',
                'badge_color' => '#e0f2fe',
                'open_time' => '08:30',
                'close_time' => '15:30',
                'default_prep_minutes' => 8,
                'commission_rate_bps' => 450,
                'bank_name' => 'BCA',
                'bank_account_number' => '1234567890',
                'bank_account_name' => 'Wati Suryani',
            ])
            ->assertCreated()
            ->assertJsonPath('data.name', 'Warung Bakso Bu Wati')
            ->assertJsonPath('data.commission_rate_bps', 450)
            ->assertJsonPath('data.open_time', '08:30:00')
            ->assertJsonPath('data.close_time', '15:30:00')
            ->assertJsonPath('data.owner.email', 'wati@tenant.com');

        $newTenantId = (int) $createRes->json('data.id');

        // Pemilik baru langsung bisa login sebagai tenant_owner
        $this->postJson('/api/v1/auth/login', [
            'identity' => 'wati@tenant.com',
            'password' => 'rahasia123',
        ])
            ->assertOk()
            ->assertJsonPath('data.user.role', 'tenant_owner')
            ->assertJsonPath('data.user.tenant.id', $newTenantId);

        // Tenant baru muncul di katalog publik
        $catalogBefore = $this->getJson('/api/v1/catalog')->assertOk();
        $tenantIdsBefore = collect($catalogBefore->json('data.tenants'))->pluck('id')->all();
        $this->assertContains($newTenantId, $tenantIdsBefore);

        // 2. Edit profil, jam operasional, komisi & nonaktifkan tenant
        $buRiniTenant = Tenant::query()->where('slug', 'dapur-bu-rini')->firstOrFail();

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/v1/admin/tenants/{$buRiniTenant->id}", [
                'commission_rate_bps' => 750,
                'open_time' => '09:00',
                'close_time' => '15:00',
                'is_active' => false,
            ])
            ->assertOk()
            ->assertJsonPath('data.commission_rate_bps', 750)
            ->assertJsonPath('data.open_time', '09:00:00')
            ->assertJsonPath('data.close_time', '15:00:00')
            ->assertJsonPath('data.is_active', false);

        // Tenant nonaktif & seluruh menunya otomatis tersembunyi dari katalog publik!
        $catalogAfter = $this->getJson('/api/v1/catalog')->assertOk();
        $tenantSlugsAfter = collect($catalogAfter->json('data.tenants'))->pluck('slug')->all();
        $menuTenantIdsAfter = collect($catalogAfter->json('data.menus'))->pluck('tenant_id')->unique()->all();

        $this->assertNotContains('dapur-bu-rini', $tenantSlugsAfter);
        $this->assertNotContains($buRiniTenant->id, $menuTenantIdsAfter);

        // Daftar admin masih menampilkan seluruh tenant termasuk yang nonaktif
        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/v1/admin/tenants')
            ->assertOk()
            ->assertJsonCount(4, 'data');

        // Validasi jam tutup <= jam buka ditolak 422
        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/v1/admin/tenants/{$buRiniTenant->id}", [
                'open_time' => '15:00',
                'close_time' => '14:00',
            ])
            ->assertStatus(422);

        // Validasi jam invalid (mis. 25:99) ditolak 422 (cegah HTTP 500 MySQL)
        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/v1/admin/tenants/{$buRiniTenant->id}", [
                'open_time' => '25:99',
                'close_time' => '26:99',
            ])
            ->assertStatus(422);

        // Pemilik stan yang dinonaktifkan tidak boleh bisa login
        $this->postJson('/api/v1/auth/login', [
            'identity' => 'rini@tenant.com',
            'password' => 'password',
        ])->assertStatus(422);

        Event::assertDispatched(OrderActivityLogged::class);
    }

    public function test_admin_overview_aggregates_gmv_commission_service_fee_and_recent_orders(): void
    {
        $admin = User::query()->where('email', 'admin@eatsy.id')->firstOrFail();
        $student = User::query()->where('username', 'mhs1')->firstOrFail();
        $ayamGeprek = Menu::query()->where('name', 'Ayam Geprek Sambal Bawang')->firstOrFail(); // 18.000, komisi 5% = 900
        $esTeh = Menu::query()->where('name', 'Es Teh Lemon')->firstOrFail(); // 5.000, komisi 5% = 250

        // Checkout & bayar lunas 1 transaksi lintas 2 stan:
        // subtotal = 18.000 + 2*5.000 = 28.000; service_fee = 1.000; total GMV = 29.000
        // commission = 900 + 500 = 1.400; platform_revenue = 2.400; net escrow = 26.600
        $checkoutRes = $this->actingAs($student, 'sanctum')
            ->withHeader('Idempotency-Key', 'admin-overview-order-001')
            ->postJson('/api/v1/checkout', [
                'order_type' => 'self_order',
                'table_number' => '05',
                'items' => [
                    ['menu_id' => $ayamGeprek->id, 'quantity' => 1],
                    ['menu_id' => $esTeh->id, 'quantity' => 2],
                ],
            ])
            ->assertCreated();

        $paymentId = (int) $checkoutRes->json('data.payment.id');
        $this->actingAs($student, 'sanctum')
            ->postJson("/api/v1/payments/{$paymentId}/simulate", ['outcome' => 'paid'])
            ->assertOk();

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/v1/admin/overview')
            ->assertOk()
            ->assertJsonPath('data.metrics.active_orders_count', 1)
            ->assertJsonPath('data.metrics.in_progress_orders_count', 1)
            ->assertJsonPath('data.metrics.today_paid_orders_count', 1)
            ->assertJsonPath('data.metrics.today_gmv_amount', 29000)
            ->assertJsonPath('data.metrics.today_service_fee_amount', 1000)
            ->assertJsonPath('data.metrics.today_commission_amount', 1400)
            ->assertJsonPath('data.metrics.today_platform_revenue_amount', 2400)
            ->assertJsonPath('data.metrics.total_escrow_balance', 26600)
            ->assertJsonPath('data.metrics.active_tenants_count', 3)
            ->assertJsonPath('data.metrics.open_tenants_count', 3)
            ->assertJsonCount(1, 'data.recent_orders')
            ->assertJsonCount(3, 'data.tenant_breakdown');

        // Setelah pembatalan parsial pada Dapur Bu Rini (Rp18.000), KPI subtotal & GMV harus menyesuaikan
        $buRiniOwner = User::query()->where('email', 'rini@tenant.com')->firstOrFail();
        $buRiniSubId = (int) collect($checkoutRes->json('data.tenant_orders'))
            ->firstWhere('tenant.slug', 'dapur-bu-rini')['id'];

        $this->actingAs($buRiniOwner, 'sanctum')
            ->postJson("/api/v1/tenant/orders/{$buRiniSubId}/cancel", [
                'reason' => 'Bahan ayam habis mendadak',
            ])
            ->assertOk();

        // Tersisa Seger Bar: subtotal 10.000, service_fee 1.000 => GMV 11.000; komisi 500; escrow 9.500
        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/v1/admin/overview')
            ->assertOk()
            ->assertJsonPath('data.metrics.today_subtotal_amount', 10000)
            ->assertJsonPath('data.metrics.today_gmv_amount', 11000)
            ->assertJsonPath('data.metrics.today_commission_amount', 500)
            ->assertJsonPath('data.metrics.total_escrow_balance', 9500);
    }
}
