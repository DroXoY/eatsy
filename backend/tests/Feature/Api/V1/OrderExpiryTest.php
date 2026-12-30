<?php

declare(strict_types=1);

namespace Tests\Feature\Api\V1;

use App\Enums\OrderOverallStatus;
use App\Enums\OrderPaymentStatus;
use App\Enums\StockMovementReason;
use App\Events\MenuStockUpdated;
use App\Jobs\ExpireUnpaidOrderJob;
use App\Models\Menu;
use App\Models\Order;
use App\Models\StockMovement;
use App\Models\User;
use App\Services\OrderExpiryService;
use Database\Seeders\InitialDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

final class OrderExpiryTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(InitialDataSeeder::class);
    }

    public function test_expire_unpaid_order_job_restocks_expired_orders_and_skips_active_or_paid(): void
    {
        $student = User::query()->where('username', 'mhs1')->firstOrFail();
        $nasiGoreng = Menu::query()->where('name', 'Nasi Goreng Kampung')->firstOrFail(); // stock 12
        $initialStock = $nasiGoreng->stock;

        $checkoutRes = $this->actingAs($student, 'sanctum')
            ->withHeader('Idempotency-Key', 'expiry-job-001')
            ->postJson('/api/v1/checkout', [
                'items' => [['menu_id' => $nasiGoreng->id, 'quantity' => 3]],
            ])
            ->assertCreated();

        $orderId = (int) $checkoutRes->json('data.id');
        $this->assertSame($initialStock - 3, $nasiGoreng->refresh()->stock);

        // Sebelum melewati expires_at, job tidak boleh membatalkan pesanan
        $expiryService = $this->app->make(OrderExpiryService::class);
        (new ExpireUnpaidOrderJob($orderId))->handle($expiryService);

        $order = Order::query()->findOrFail($orderId);
        $this->assertSame(OrderPaymentStatus::Pending, $order->payment_status);
        $this->assertSame($initialStock - 3, $nasiGoreng->refresh()->stock);

        // Geser waktu 11 menit ke depan (melewati batas 10 menit QRIS)
        Event::fake([MenuStockUpdated::class]);
        $this->travel(11)->minutes();

        (new ExpireUnpaidOrderJob)->handle($expiryService);

        $order->refresh();
        $this->assertSame(OrderPaymentStatus::Expired, $order->payment_status);
        $this->assertSame(OrderOverallStatus::Cancelled, $order->overall_status);
        $this->assertSame($initialStock, $nasiGoreng->refresh()->stock);

        $this->assertTrue(
            StockMovement::query()
                ->where('menu_id', $nasiGoreng->id)
                ->where('reason', StockMovementReason::OrderExpired)
                ->where('change_qty', 3)
                ->exists(),
        );

        Event::assertDispatched(MenuStockUpdated::class, 1);
    }

    public function test_order_show_lazily_expires_overdue_pending_payment_and_restores_stock(): void
    {
        $student = User::query()->where('username', 'mhs1')->firstOrFail();
        $nasiGoreng = Menu::query()->where('name', 'Nasi Goreng Kampung')->firstOrFail();
        $initialStock = $nasiGoreng->stock;

        $checkoutRes = $this->actingAs($student, 'sanctum')
            ->withHeader('Idempotency-Key', 'lazy-expiry-001')
            ->postJson('/api/v1/checkout', [
                'items' => [['menu_id' => $nasiGoreng->id, 'quantity' => 2]],
            ])
            ->assertCreated();

        $orderCode = (string) $checkoutRes->json('data.order_code');
        $this->assertSame($initialStock - 2, $nasiGoreng->refresh()->stock);

        // Lewati batas waktu 10 menit tanpa menjalankan queue worker/scheduler
        $this->travel(12)->minutes();

        $this->actingAs($student, 'sanctum')
            ->getJson("/api/v1/orders/{$orderCode}")
            ->assertOk()
            ->assertJsonPath('data.payment_status', 'expired')
            ->assertJsonPath('data.overall_status', 'cancelled');

        $this->assertSame($initialStock, $nasiGoreng->refresh()->stock);
    }
}
