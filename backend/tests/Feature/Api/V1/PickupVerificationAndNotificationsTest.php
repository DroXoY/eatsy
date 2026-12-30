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

final class PickupVerificationAndNotificationsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(InitialDataSeeder::class);
    }

    public function test_ready_status_persists_in_app_notification_and_kds_verifies_pickup_code(): void
    {
        $student = User::query()->where('username', 'mhs1')->firstOrFail();
        $otherStudent = User::query()->where('username', 'mhs2')->firstOrFail();
        $buRini = User::query()->where('email', 'rini@tenant.com')->firstOrFail();
        $pakDjo = User::query()->where('email', 'djo@tenant.com')->firstOrFail();

        $ayamGeprek = Menu::query()->where('name', 'Ayam Geprek Sambal Bawang')->firstOrFail();

        // Checkout & bayar lunas
        $checkoutRes = $this->actingAs($student, 'sanctum')
            ->withHeader('Idempotency-Key', 'pickup-verify-001')
            ->postJson('/api/v1/checkout', [
                'items' => [['menu_id' => $ayamGeprek->id, 'quantity' => 1]],
            ])
            ->assertCreated();

        $orderId = (int) $checkoutRes->json('data.id');
        $orderCode = (string) $checkoutRes->json('data.order_code');
        $paymentId = (int) $checkoutRes->json('data.payment.id');

        $this->actingAs($student, 'sanctum')
            ->postJson("/api/v1/payments/{$paymentId}/simulate", ['outcome' => 'paid'])
            ->assertOk();

        $subOrder = TenantOrder::query()
            ->where('order_id', $orderId)
            ->where('tenant_id', $buRini->tenant->id)
            ->firstOrFail();

        // 1. Verifikasi kode saat status masih 'received' -> ditolak 422 ORDER_NOT_READY
        $this->actingAs($buRini, 'sanctum')
            ->postJson("/api/v1/tenant/orders/{$subOrder->id}/verify-pickup", [
                'pickup_code' => $subOrder->pickup_code,
            ])
            ->assertStatus(422)
            ->assertJsonPath('error_code', 'ORDER_NOT_READY');

        // 2. Ubah ke cooking lalu ready -> pastikan event membawa tenant_name, status, pickup_code & notifikasi tersimpan
        Event::fake([TenantOrderStatusUpdated::class]);

        $this->actingAs($buRini, 'sanctum')
            ->patchJson("/api/v1/tenant/orders/{$subOrder->id}/status", ['status' => 'cooking'])
            ->assertOk();

        $this->actingAs($buRini, 'sanctum')
            ->patchJson("/api/v1/tenant/orders/{$subOrder->id}/status", ['status' => 'ready'])
            ->assertOk();

        Event::assertDispatched(TenantOrderStatusUpdated::class, function (TenantOrderStatusUpdated $event) use ($subOrder, $orderCode): bool {
            return $event->status === 'ready'
                && $event->orderCode === $orderCode
                && $event->pickupCode === $subOrder->pickup_code
                && $event->tenantName === 'Dapur Bu Rini'
                && $event->statusLabel === 'Siap diambil';
        });

        // 3. Cek endpoint GET /api/v1/notifications milik mahasiswa (tersedia meski browser sempat tertutup)
        $notifList = $this->actingAs($student, 'sanctum')
            ->getJson('/api/v1/notifications')
            ->assertOk()
            ->assertJsonPath('data.unread_count', 1)
            ->assertJsonCount(1, 'data.notifications')
            ->assertJsonPath('data.notifications.0.kind', 'order_ready')
            ->assertJsonPath('data.notifications.0.data.pickup_code', $subOrder->pickup_code)
            ->assertJsonPath('data.notifications.0.data.tenant_name', 'Dapur Bu Rini')
            ->assertJsonPath('data.notifications.0.is_read', false);

        $notificationId = (string) $notifList->json('data.notifications.0.id');

        // Mahasiswa lain tidak bisa menandai notifikasi milik mhs1 -> 404
        $this->actingAs($otherStudent, 'sanctum')
            ->patchJson("/api/v1/notifications/{$notificationId}/read")
            ->assertNotFound();

        // Pemilik menandai notifikasi sudah dibaca -> unread_count = 0
        $this->actingAs($student, 'sanctum')
            ->patchJson("/api/v1/notifications/{$notificationId}/read")
            ->assertOk()
            ->assertJsonPath('data.is_read', true);

        $this->actingAs($student, 'sanctum')
            ->getJson('/api/v1/notifications')
            ->assertOk()
            ->assertJsonPath('data.unread_count', 0);

        // 4. Tenant lain tidak boleh memverifikasi kode stan Bu Rini -> 403
        $this->actingAs($pakDjo, 'sanctum')
            ->postJson("/api/v1/tenant/orders/{$subOrder->id}/verify-pickup", [
                'pickup_code' => $subOrder->pickup_code,
            ])
            ->assertForbidden();

        // 5. Kode pengambilan salah -> ditolak 422 INVALID_PICKUP_CODE
        $this->actingAs($buRini, 'sanctum')
            ->postJson("/api/v1/tenant/orders/{$subOrder->id}/verify-pickup", [
                'pickup_code' => 'ES-000',
            ])
            ->assertStatus(422)
            ->assertJsonPath('error_code', 'INVALID_PICKUP_CODE');

        // 6. Kode pengambilan valid (case-insensitive + spasi) -> sukses picked_up & order completed
        $this->actingAs($buRini, 'sanctum')
            ->postJson("/api/v1/tenant/orders/{$subOrder->id}/verify-pickup", [
                'pickup_code' => '  '.strtolower($subOrder->pickup_code).'  ',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'picked_up');

        $this->assertSame(
            OrderOverallStatus::Completed,
            Order::query()->findOrFail($orderId)->overall_status,
        );
    }
}
