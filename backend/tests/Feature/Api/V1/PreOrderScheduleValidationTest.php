<?php

declare(strict_types=1);

namespace Tests\Feature\Api\V1;

use App\Models\Menu;
use App\Models\Tenant;
use App\Models\User;
use Carbon\Carbon;
use Database\Seeders\InitialDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class PreOrderScheduleValidationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(InitialDataSeeder::class);
        // Set waktu deterministik pukul 10:00 WIB (dalam jam buka 08:00–16:00 WIB)
        Carbon::setTestNow(Carbon::create(2026, 12, 30, 10, 0, 0, 'Asia/Jakarta'));
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_cart_estimate_validates_schedule_and_exposes_operating_bounds(): void
    {
        $ayamGeprek = Menu::query()->where('name', 'Ayam Geprek Sambal Bawang')->firstOrFail();

        // Jadwal di luar jam operasional (17:00 WIB) -> schedule.is_valid = false + warning OUTSIDE_OPERATING_HOURS
        $this->postJson('/api/v1/cart/estimate', [
            'order_type' => 'pre_order',
            'pickup_mode' => 'scheduled',
            'scheduled_pickup_at' => '2026-12-30T17:00:00+07:00',
            'items' => [
                ['menu_id' => $ayamGeprek->id, 'quantity' => 1],
            ],
        ])
            ->assertOk()
            ->assertJsonPath('data.order_type', 'pre_order')
            ->assertJsonPath('data.pickup_mode', 'scheduled')
            ->assertJsonPath('data.schedule.is_valid', false)
            ->assertJsonPath('data.schedule.error_code', 'OUTSIDE_OPERATING_HOURS')
            ->assertJsonPath('data.schedule.open_time', '08:00:00')
            ->assertJsonPath('data.schedule.close_time', '16:00:00');

        // Jadwal sah pukul 11:30 WIB -> schedule.is_valid = true
        $this->postJson('/api/v1/cart/estimate', [
            'order_type' => 'pre_order',
            'pickup_mode' => 'scheduled',
            'scheduled_pickup_at' => '2026-12-30T11:30:00+07:00',
            'items' => [
                ['menu_id' => $ayamGeprek->id, 'quantity' => 1],
            ],
        ])
            ->assertOk()
            ->assertJsonPath('data.schedule.is_valid', true)
            ->assertJsonPath('data.warnings', []);
    }

    public function test_checkout_validates_preorder_lead_time_operating_hours_and_table_number(): void
    {
        $student = User::query()->where('username', 'mhs1')->firstOrFail();
        $ayamGeprek = Menu::query()->where('name', 'Ayam Geprek Sambal Bawang')->firstOrFail();
        $esTeh = Menu::query()->where('name', 'Es Teh Lemon')->firstOrFail();

        // 1. Mode scheduled tanpa scheduled_pickup_at -> 422 SCHEDULE_REQUIRED
        $this->actingAs($student, 'sanctum')
            ->withHeader('Idempotency-Key', 'preorder-missing-time')
            ->postJson('/api/v1/checkout', [
                'order_type' => 'pre_order',
                'pickup_mode' => 'scheduled',
                'items' => [['menu_id' => $ayamGeprek->id, 'quantity' => 1]],
            ])
            ->assertStatus(422)
            ->assertJsonPath('error_code', 'SCHEDULE_REQUIRED');

        // 2. Jadwal terlalu cepat (10:05 WIB, padahal minimal jeda 15 menit dari 10:00) -> 422 SCHEDULE_TOO_SOON
        $this->actingAs($student, 'sanctum')
            ->withHeader('Idempotency-Key', 'preorder-too-soon')
            ->postJson('/api/v1/checkout', [
                'order_type' => 'pre_order',
                'pickup_mode' => 'scheduled',
                'scheduled_pickup_at' => '2026-12-30T10:05:00+07:00',
                'items' => [['menu_id' => $ayamGeprek->id, 'quantity' => 1]],
            ])
            ->assertStatus(422)
            ->assertJsonPath('error_code', 'SCHEDULE_TOO_SOON');

        // 2b. Jadwal untuk besok wajib ditolak 422 SCHEDULE_TOO_FAR (khusus hari ini saja)
        $this->actingAs($student, 'sanctum')
            ->withHeader('Idempotency-Key', 'preorder-tomorrow-rejected')
            ->postJson('/api/v1/checkout', [
                'order_type' => 'pre_order',
                'pickup_mode' => 'scheduled',
                'scheduled_pickup_at' => '2026-12-31T10:00:00+07:00',
                'items' => [['menu_id' => $ayamGeprek->id, 'quantity' => 1]],
            ])
            ->assertStatus(422)
            ->assertJsonPath('error_code', 'SCHEDULE_TOO_FAR');

        // 3. Persempit jam tutup Seger Bar menjadi 14:00 -> jadwal 15:00 harus ditolak 422 OUTSIDE_OPERATING_HOURS
        $segerBar = Tenant::query()->findOrFail($esTeh->tenant_id);
        $segerBar->update(['close_time' => '14:00:00']);

        $this->actingAs($student, 'sanctum')
            ->withHeader('Idempotency-Key', 'preorder-outside-tenant-hours')
            ->postJson('/api/v1/checkout', [
                'order_type' => 'pre_order',
                'pickup_mode' => 'scheduled',
                'scheduled_pickup_at' => '2026-12-30T15:00:00+07:00',
                'items' => [
                    ['menu_id' => $ayamGeprek->id, 'quantity' => 1],
                    ['menu_id' => $esTeh->id, 'quantity' => 1],
                ],
            ])
            ->assertStatus(422)
            ->assertJsonPath('error_code', 'OUTSIDE_OPERATING_HOURS');

        // 4. Jadwal valid 12:00 WIB dengan mode pre_order -> sukses & table_number selalu null
        $this->actingAs($student, 'sanctum')
            ->withHeader('Idempotency-Key', 'preorder-valid-001')
            ->postJson('/api/v1/checkout', [
                'order_type' => 'pre_order',
                'table_number' => '12', // harus diabaikan untuk pre_order
                'pickup_mode' => 'scheduled',
                'scheduled_pickup_at' => '2026-12-30T12:00:00+07:00',
                'items' => [
                    ['menu_id' => $ayamGeprek->id, 'quantity' => 1],
                    ['menu_id' => $esTeh->id, 'quantity' => 1],
                ],
            ])
            ->assertCreated()
            ->assertJsonPath('data.order_type', 'pre_order')
            ->assertJsonPath('data.table_number', null)
            ->assertJsonPath('data.pickup_mode', 'scheduled');

        // 5. Mode self_order dengan table_number -> menyimpan nomor meja
        $this->actingAs($student, 'sanctum')
            ->withHeader('Idempotency-Key', 'selforder-table-001')
            ->postJson('/api/v1/checkout', [
                'order_type' => 'self_order',
                'table_number' => 'A-09',
                'pickup_mode' => 'asap',
                'items' => [['menu_id' => $ayamGeprek->id, 'quantity' => 1]],
            ])
            ->assertCreated()
            ->assertJsonPath('data.order_type', 'self_order')
            ->assertJsonPath('data.table_number', 'A-09')
            ->assertJsonPath('data.pickup_mode', 'asap');
    }
}
