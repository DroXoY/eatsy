<?php

declare(strict_types=1);

namespace Tests\Feature\Api\V1;

use App\Enums\OrderOverallStatus;
use App\Events\TenantOrderStatusUpdated;
use App\Models\Menu;
use App\Models\Order;
use App\Models\TenantOrder;
use App\Models\User;
use Database\Seeders\InitialDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

final class KdsOrderManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(InitialDataSeeder::class);
    }

    public function test_kds_state_machine_authorization_and_overall_order_status_sync(): void
    {
        $student = User::query()->where('username', 'mhs1')->firstOrFail();
        $buRini = User::query()->where('email', 'rini@tenant.com')->firstOrFail();
        $pakDjo = User::query()->where('email', 'djo@tenant.com')->firstOrFail();
        $kakSari = User::query()->where('email', 'sari@tenant.com')->firstOrFail();

        $ayamGeprek = Menu::query()->where('name', 'Ayam Geprek Sambal Bawang')->firstOrFail(); // Bu Rini
        $esTeh = Menu::query()->where('name', 'Es Teh Lemon')->firstOrFail(); // Seger Bar (Kak Sari)

        // Checkout lintas 2 stan
        $checkoutRes = $this->actingAs($student, 'sanctum')
            ->withHeader('Idempotency-Key', 'kds-flow-001')
            ->postJson('/api/v1/checkout', [
                'items' => [
                    ['menu_id' => $ayamGeprek->id, 'quantity' => 1],
                    ['menu_id' => $esTeh->id, 'quantity' => 1],
                ],
            ])
            ->assertCreated();

        $orderId = (int) $checkoutRes->json('data.id');
        $paymentId = (int) $checkoutRes->json('data.payment.id');

        $buRiniSubOrder = TenantOrder::query()
            ->where('order_id', $orderId)
            ->where('tenant_id', $buRini->tenant->id)
            ->firstOrFail();
        $segerBarSubOrder = TenantOrder::query()
            ->where('order_id', $orderId)
            ->where('tenant_id', $kakSari->tenant->id)
            ->firstOrFail();

        // Sebelum dibayar, transisi dari pending_payment ke cooking ditolak 409
        $this->actingAs($buRini, 'sanctum')
            ->patchJson("/api/v1/tenant/orders/{$buRiniSubOrder->id}/status", ['status' => 'cooking'])
            ->assertStatus(409)
            ->assertJsonPath('error_code', 'INVALID_STATUS_TRANSITION');

        // Lunasi pembayaran via simulator
        $this->actingAs($student, 'sanctum')
            ->postJson("/api/v1/payments/{$paymentId}/simulate", ['outcome' => 'paid'])
            ->assertOk();

        // Bu Rini melihat 1 antrean aktif di KDS beserta saldo escrow-nya
        $this->actingAs($buRini, 'sanctum')
            ->getJson('/api/v1/tenant/orders')
            ->assertOk()
            ->assertJsonPath('data.counts.received', 1)
            ->assertJsonPath('data.tenant.current_balance', 17100)
            ->assertJsonCount(1, 'data.active_orders');

        // Pak Djo tidak boleh mengubah pesanan milik Bu Rini -> 403
        $this->actingAs($pakDjo, 'sanctum')
            ->patchJson("/api/v1/tenant/orders/{$buRiniSubOrder->id}/status", ['status' => 'cooking'])
            ->assertForbidden();

        // Mahasiswa tidak boleh mengakses KDS -> 403
        $this->actingAs($student, 'sanctum')
            ->getJson('/api/v1/tenant/orders')
            ->assertForbidden();

        // Lompatan status tidak sah: received -> picked_up wajib ditolak (422 karena picked_up harus lewat verify-pickup)
        $this->actingAs($buRini, 'sanctum')
            ->patchJson("/api/v1/tenant/orders/{$buRiniSubOrder->id}/status", ['status' => 'picked_up'])
            ->assertStatus(422)
            ->assertJsonPath('error_code', 'VALIDATION_ERROR');

        Event::fake([TenantOrderStatusUpdated::class]);

        // Transisi sah Bu Rini: received -> cooking -> ready
        $this->actingAs($buRini, 'sanctum')
            ->patchJson("/api/v1/tenant/orders/{$buRiniSubOrder->id}/status", ['status' => 'cooking'])
            ->assertOk()
            ->assertJsonPath('data.status', 'cooking');

        $this->actingAs($buRini, 'sanctum')
            ->patchJson("/api/v1/tenant/orders/{$buRiniSubOrder->id}/status", ['status' => 'ready'])
            ->assertOk()
            ->assertJsonPath('data.status', 'ready');

        // Seger Bar belum ready, sehingga overall_status masih in_progress
        $this->assertSame(
            OrderOverallStatus::InProgress,
            Order::query()->findOrFail($orderId)->overall_status,
        );

        // Seger Bar menyelesaikan received -> cooking -> ready
        $this->actingAs($kakSari, 'sanctum')
            ->patchJson("/api/v1/tenant/orders/{$segerBarSubOrder->id}/status", ['status' => 'cooking'])
            ->assertOk();

        $this->actingAs($kakSari, 'sanctum')
            ->patchJson("/api/v1/tenant/orders/{$segerBarSubOrder->id}/status", ['status' => 'ready'])
            ->assertOk();

        // Kedua stan sudah ready -> overall_status menjadi ready
        $this->assertSame(
            OrderOverallStatus::Ready,
            Order::query()->findOrFail($orderId)->overall_status,
        );

        // Bypass picked_up via PATCH /status tanpa verify-pickup wajib ditolak 422 (PBI-13)
        $this->actingAs($buRini, 'sanctum')
            ->patchJson("/api/v1/tenant/orders/{$buRiniSubOrder->id}/status", ['status' => 'picked_up'])
            ->assertStatus(422);

        // Kedua stan diverifikasi kode ambil -> overall_status menjadi completed
        $this->actingAs($buRini, 'sanctum')
            ->postJson("/api/v1/tenant/orders/{$buRiniSubOrder->id}/verify-pickup", [
                'pickup_code' => $buRiniSubOrder->pickup_code,
            ])
            ->assertOk();

        $this->actingAs($kakSari, 'sanctum')
            ->postJson("/api/v1/tenant/orders/{$segerBarSubOrder->id}/verify-pickup", [
                'pickup_code' => $segerBarSubOrder->pickup_code,
            ])
            ->assertOk();

        $this->assertSame(
            OrderOverallStatus::Completed,
            Order::query()->findOrFail($orderId)->overall_status,
        );

        // Tidak boleh mundur dari picked_up -> cooking
        $this->actingAs($buRini, 'sanctum')
            ->patchJson("/api/v1/tenant/orders/{$buRiniSubOrder->id}/status", ['status' => 'cooking'])
            ->assertStatus(409);

        Event::assertDispatched(TenantOrderStatusUpdated::class, 6);
    }
}
