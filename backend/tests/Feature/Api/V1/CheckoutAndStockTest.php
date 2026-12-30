<?php

declare(strict_types=1);

namespace Tests\Feature\Api\V1;

use App\Enums\StockMovementReason;
use App\Events\MenuStockUpdated;
use App\Models\Menu;
use App\Models\Order;
use App\Models\StockMovement;
use App\Models\Tenant;
use App\Models\User;
use Database\Seeders\InitialDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

final class CheckoutAndStockTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(InitialDataSeeder::class);
    }

    public function test_cross_tenant_checkout_calculates_server_prices_reserves_stock_and_is_idempotent(): void
    {
        Event::fake([MenuStockUpdated::class]);

        $student = User::query()->where('username', 'mhs1')->firstOrFail();
        $otherStudent = User::query()->where('username', 'mhs2')->firstOrFail();
        $ayamGeprek = Menu::query()->where('name', 'Ayam Geprek Sambal Bawang')->firstOrFail(); // Rp18.000, stock 8
        $esTeh = Menu::query()->where('name', 'Es Teh Lemon')->firstOrFail(); // Rp5.000, stock 18

        $idempotencyKey = 'checkout-test-key-001';

        $response = $this->actingAs($student, 'sanctum')
            ->withHeader('Idempotency-Key', $idempotencyKey)
            ->postJson('/api/v1/checkout', [
                'order_type' => 'self_order',
                'table_number' => '07',
                'pickup_mode' => 'asap',
                'items' => [
                    ['menu_id' => $ayamGeprek->id, 'quantity' => 2, 'price' => 1], // spoofed price ignored
                    ['menu_id' => $esTeh->id, 'quantity' => 3],
                ],
            ]);

        // 2*18000 + 3*5000 = 36000 + 15000 = 51000; service fee 1000 => 52000
        $response->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.subtotal_amount', 51000)
            ->assertJsonPath('data.service_fee_amount', 1000)
            ->assertJsonPath('data.total_amount', 52000)
            ->assertJsonPath('data.payment_status', 'pending')
            ->assertJsonPath('data.overall_status', 'pending_payment')
            ->assertJsonPath('data.payment.amount', 52000)
            ->assertJsonPath('data.payment.status', 'pending')
            ->assertJsonCount(2, 'data.tenant_orders');

        $orderCode = (string) $response->json('data.order_code');

        // Verifikasi stok berkurang dan tercatat di stock_movements
        $this->assertSame(6, $ayamGeprek->refresh()->stock);
        $this->assertSame(15, $esTeh->refresh()->stock);

        $reservedMovements = StockMovement::query()
            ->where('reason', StockMovementReason::OrderReserved)
            ->get();

        $this->assertCount(2, $reservedMovements);
        $this->assertNotNull($reservedMovements->first()?->tenant_order_id);

        Event::assertDispatched(MenuStockUpdated::class, 2);

        // Replay dengan Idempotency-Key sama oleh user sama -> tidak membuat order baru / kurangi stok lagi
        $replay = $this->actingAs($student, 'sanctum')
            ->withHeader('Idempotency-Key', $idempotencyKey)
            ->postJson('/api/v1/checkout', [
                'items' => [
                    ['menu_id' => $ayamGeprek->id, 'quantity' => 2],
                    ['menu_id' => $esTeh->id, 'quantity' => 3],
                ],
            ]);

        $replay->assertOk()
            ->assertJsonPath('data.order_code', $orderCode);
        $this->assertSame(6, $ayamGeprek->refresh()->stock);
        $this->assertSame(1, Order::query()->count());

        // Idempotency-Key sama oleh user berbeda -> 409 Conflict
        $this->actingAs($otherStudent, 'sanctum')
            ->withHeader('Idempotency-Key', $idempotencyKey)
            ->postJson('/api/v1/checkout', [
                'items' => [['menu_id' => $esTeh->id, 'quantity' => 1]],
            ])
            ->assertStatus(409)
            ->assertJsonPath('error_code', 'IDEMPOTENCY_CONFLICT');

        // Pemilik bisa melihat list & detail order; mahasiswa lain ditolak 403
        $this->actingAs($student, 'sanctum')
            ->getJson('/api/v1/orders')
            ->assertOk()
            ->assertJsonCount(1, 'data');

        $this->actingAs($student, 'sanctum')
            ->getJson("/api/v1/orders/{$orderCode}")
            ->assertOk()
            ->assertJsonPath('data.order_code', $orderCode);

        $this->actingAs($otherStudent, 'sanctum')
            ->getJson("/api/v1/orders/{$orderCode}")
            ->assertForbidden();
    }

    public function test_checkout_rejects_out_of_stock_or_closed_tenant_and_rolls_back(): void
    {
        $student = User::query()->where('username', 'mhs1')->firstOrFail();
        $ayamGeprek = Menu::query()->where('name', 'Ayam Geprek Sambal Bawang')->firstOrFail();
        $esTeh = Menu::query()->where('name', 'Es Teh Lemon')->firstOrFail();

        $ayamGeprek->update(['stock' => 1]);
        $initialEsTehStock = $esTeh->stock;

        // Pesan 2 padahal stok tersisa 1 -> harus ditolak 422 dan stok Es Teh tidak berkurang
        $this->actingAs($student, 'sanctum')
            ->withHeader('Idempotency-Key', 'oos-key-001')
            ->postJson('/api/v1/checkout', [
                'items' => [
                    ['menu_id' => $esTeh->id, 'quantity' => 2],
                    ['menu_id' => $ayamGeprek->id, 'quantity' => 2],
                ],
            ])
            ->assertStatus(422)
            ->assertJsonPath('error_code', 'INSUFFICIENT_STOCK');

        $this->assertSame(0, Order::query()->count());
        $this->assertSame($initialEsTehStock, $esTeh->refresh()->stock);
        $this->assertSame(1, $ayamGeprek->refresh()->stock);

        // Jika stan tutup -> ditolak 422 TENANT_CLOSED
        $tenant = Tenant::query()->findOrFail($esTeh->tenant_id);
        $tenant->update(['is_open' => false]);

        $this->actingAs($student, 'sanctum')
            ->withHeader('Idempotency-Key', 'closed-key-001')
            ->postJson('/api/v1/checkout', [
                'items' => [['menu_id' => $esTeh->id, 'quantity' => 1]],
            ])
            ->assertStatus(422)
            ->assertJsonPath('error_code', 'TENANT_CLOSED');
    }
}
