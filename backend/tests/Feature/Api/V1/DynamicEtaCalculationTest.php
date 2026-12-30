<?php

declare(strict_types=1);

namespace Tests\Feature\Api\V1;

use App\Enums\OrderOverallStatus;
use App\Enums\OrderPaymentStatus;
use App\Enums\OrderType;
use App\Enums\PickupMode;
use App\Enums\TenantOrderStatus;
use App\Models\Menu;
use App\Models\Order;
use App\Models\TenantOrder;
use App\Models\User;
use Carbon\Carbon;
use Database\Seeders\InitialDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class DynamicEtaCalculationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(InitialDataSeeder::class);
        Carbon::setTestNow(Carbon::create(2026, 12, 30, 10, 0, 0, 'Asia/Jakarta'));
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_cart_estimate_and_checkout_compute_dynamic_eta_from_active_kds_queue(): void
    {
        config()->set('eatsy.eta_minutes_per_active_order', 3);

        $student = User::query()->where('username', 'mhs1')->firstOrFail();
        $ayamGeprek = Menu::query()->where('name', 'Ayam Geprek Sambal Bawang')->firstOrFail(); // prep = 12 mnt
        $esTeh = Menu::query()->where('name', 'Es Teh Lemon')->firstOrFail(); // prep = 3 mnt

        // 1. Saat antrean KDS kosong: Bu Rini = 12 mnt (0 antrean), Seger Bar = 3 mnt (0 antrean)
        $emptyQueueRes = $this->postJson('/api/v1/cart/estimate', [
            'items' => [
                ['menu_id' => $ayamGeprek->id, 'quantity' => 1],
                ['menu_id' => $esTeh->id, 'quantity' => 1],
            ],
        ])->assertOk();

        $emptyQueueRes
            ->assertJsonPath('data.max_estimated_prep_minutes', 12)
            ->assertJsonPath('data.total_active_queue_count', 0)
            ->assertJsonPath('data.eta_minutes_per_queue', 3);

        // 2. Tambah 2 antrean aktif ('received', 'cooking') + 2 non-aktif ('ready', 'picked_up') pada Dapur Bu Rini
        $this->seedQueueOrder($student->id, $ayamGeprek->tenant_id, TenantOrderStatus::Received, 'ES-901');
        $this->seedQueueOrder($student->id, $ayamGeprek->tenant_id, TenantOrderStatus::Cooking, 'ES-902');
        $this->seedQueueOrder($student->id, $ayamGeprek->tenant_id, TenantOrderStatus::Ready, 'ES-903');
        $this->seedQueueOrder($student->id, $ayamGeprek->tenant_id, TenantOrderStatus::PickedUp, 'ES-904');
        $this->seedQueueOrder($student->id, $ayamGeprek->tenant_id, TenantOrderStatus::Cancelled, 'ES-905');

        // 1 antrean aktif pada Seger Bar -> 3 + (1 * 3) = 6 mnt
        $this->seedQueueOrder($student->id, $esTeh->tenant_id, TenantOrderStatus::Received, 'ES-906');

        // Bu Rini: 12 + (2 * 3) = 18 mnt; Seger Bar: 3 + (1 * 3) = 6 mnt; total antrean = 3
        $busyRes = $this->postJson('/api/v1/cart/estimate', [
            'items' => [
                ['menu_id' => $ayamGeprek->id, 'quantity' => 1],
                ['menu_id' => $esTeh->id, 'quantity' => 1],
            ],
        ])->assertOk();

        $busyRes
            ->assertJsonPath('data.max_estimated_prep_minutes', 18)
            ->assertJsonPath('data.total_active_queue_count', 3);

        $groups = collect($busyRes->json('data.groups'))->keyBy('tenant.id');
        $this->assertSame(12, $groups[$ayamGeprek->tenant_id]['base_prep_minutes']);
        $this->assertSame(2, $groups[$ayamGeprek->tenant_id]['active_queue_count']);
        $this->assertSame(6, $groups[$ayamGeprek->tenant_id]['queue_delay_minutes']);
        $this->assertSame(18, $groups[$ayamGeprek->tenant_id]['estimated_prep_minutes']);

        $this->assertSame(3, $groups[$esTeh->tenant_id]['base_prep_minutes']);
        $this->assertSame(1, $groups[$esTeh->tenant_id]['active_queue_count']);
        $this->assertSame(6, $groups[$esTeh->tenant_id]['estimated_prep_minutes']);

        // 3. Validasi jadwal pre-order mengikuti ETA dinamis (18 menit > 15 menit default)
        // Jam sekarang 10:00 WIB -> 10:16 WIB harus ditolak SCHEDULE_TOO_SOON (min 18 menit -> 10:18 WIB)
        $this->actingAs($student, 'sanctum')
            ->withHeader('Idempotency-Key', 'eta-preorder-too-soon')
            ->postJson('/api/v1/checkout', [
                'order_type' => 'pre_order',
                'pickup_mode' => 'scheduled',
                'scheduled_pickup_at' => '2026-12-30T10:16:00+07:00',
                'items' => [['menu_id' => $ayamGeprek->id, 'quantity' => 1]],
            ])
            ->assertStatus(422)
            ->assertJsonPath('error_code', 'SCHEDULE_TOO_SOON');

        // 4. Checkout ASAP menyimpan estimated_prep_minutes & estimated_ready_at akurat pada tenant_orders & orders
        $checkoutRes = $this->actingAs($student, 'sanctum')
            ->withHeader('Idempotency-Key', 'eta-asap-checkout-001')
            ->postJson('/api/v1/checkout', [
                'order_type' => 'self_order',
                'table_number' => '07',
                'pickup_mode' => 'asap',
                'items' => [
                    ['menu_id' => $ayamGeprek->id, 'quantity' => 1],
                    ['menu_id' => $esTeh->id, 'quantity' => 1],
                ],
            ])
            ->assertCreated();

        $orderId = (int) $checkoutRes->json('data.id');
        /** @var Order $order */
        $order = Order::query()->with('tenantOrders')->findOrFail($orderId);

        $expectedMasterReady = Carbon::create(2026, 12, 30, 10, 18, 0, 'Asia/Jakarta');
        $this->assertTrue($order->estimated_ready_at->equalTo($expectedMasterReady));

        $subByTenant = $order->tenantOrders->keyBy('tenant_id');
        $this->assertSame(18, $subByTenant[$ayamGeprek->tenant_id]->estimated_prep_minutes);
        $this->assertTrue($subByTenant[$ayamGeprek->tenant_id]->estimated_ready_at->equalTo($expectedMasterReady));

        $expectedDrinkReady = Carbon::create(2026, 12, 30, 10, 6, 0, 'Asia/Jakarta');
        $this->assertSame(6, $subByTenant[$esTeh->tenant_id]->estimated_prep_minutes);
        $this->assertTrue($subByTenant[$esTeh->tenant_id]->estimated_ready_at->equalTo($expectedDrinkReady));
    }

    private function seedQueueOrder(
        int $userId,
        int $tenantId,
        TenantOrderStatus $status,
        string $pickupCode,
    ): void {
        $order = Order::query()->create([
            'order_code' => 'ORD-QUEUE-'.$pickupCode,
            'user_id' => $userId,
            'order_type' => OrderType::SelfOrder,
            'pickup_mode' => PickupMode::Asap,
            'subtotal_amount' => 10000,
            'service_fee_amount' => 1000,
            'total_amount' => 11000,
            'payment_status' => OrderPaymentStatus::Paid,
            'overall_status' => OrderOverallStatus::InProgress,
            'idempotency_key' => 'seed-queue-'.$pickupCode,
        ]);

        TenantOrder::query()->create([
            'order_id' => $order->id,
            'tenant_id' => $tenantId,
            'pickup_code' => $pickupCode,
            'status' => $status,
            'subtotal_amount' => 10000,
            'commission_amount' => 500,
            'net_tenant_amount' => 9500,
            'estimated_prep_minutes' => 10,
            'received_at' => now(),
        ]);
    }
}
