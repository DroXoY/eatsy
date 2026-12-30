<?php

declare(strict_types=1);

namespace Tests\Feature\Api\V1;

use App\Enums\LedgerEntryType;
use App\Enums\OrderOverallStatus;
use App\Enums\OrderPaymentStatus;
use App\Enums\RefundStatus;
use App\Enums\StockMovementReason;
use App\Enums\TenantOrderStatus;
use App\Events\MenuStockUpdated;
use App\Events\RefundStatusUpdated;
use App\Events\TenantOrderCancelled;
use App\Models\Menu;
use App\Models\Order;
use App\Models\StockMovement;
use App\Models\Tenant;
use App\Models\TenantOrder;
use App\Models\TenantWalletLedger;
use App\Models\User;
use Database\Seeders\InitialDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

final class PartialRefundTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(InitialDataSeeder::class);
    }

    public function test_tenant_can_partially_cancel_own_sub_order_without_disrupting_other_stall(): void
    {
        $student = User::query()->where('username', 'mhs1')->firstOrFail();
        $buRiniOwner = User::query()->where('email', 'rini@tenant.com')->firstOrFail();
        $segerBarOwner = User::query()->where('email', 'sari@tenant.com')->firstOrFail();

        $ayamGeprek = Menu::query()->where('name', 'Ayam Geprek Sambal Bawang')->firstOrFail(); // stock 8, price 18.000
        $esTeh = Menu::query()->where('name', 'Es Teh Lemon')->firstOrFail(); // stock 18, price 5.000
        $initialGeprekStock = $ayamGeprek->stock;
        $initialEsTehStock = $esTeh->stock;

        // Checkout lintas 2 stan (2× Ayam Geprek = 36.000, 2× Es Teh = 10.000) lalu lunasi
        $checkoutRes = $this->actingAs($student, 'sanctum')
            ->withHeader('Idempotency-Key', 'partial-refund-tenant-001')
            ->postJson('/api/v1/checkout', [
                'order_type' => 'self_order',
                'table_number' => '10',
                'pickup_mode' => 'asap',
                'items' => [
                    ['menu_id' => $ayamGeprek->id, 'quantity' => 2],
                    ['menu_id' => $esTeh->id, 'quantity' => 2],
                ],
            ])
            ->assertCreated();

        $orderId = (int) $checkoutRes->json('data.id');
        $paymentId = (int) $checkoutRes->json('data.payment.id');

        $this->actingAs($student, 'sanctum')
            ->postJson("/api/v1/payments/{$paymentId}/simulate", ['outcome' => 'paid'])
            ->assertOk();

        /** @var Order $order */
        $order = Order::query()->with('tenantOrders')->findOrFail($orderId);
        /** @var TenantOrder $buRiniSub */
        $buRiniSub = $order->tenantOrders->firstWhere('tenant_id', $ayamGeprek->tenant_id);
        /** @var TenantOrder $segerBarSub */
        $segerBarSub = $order->tenantOrders->firstWhere('tenant_id', $esTeh->tenant_id);

        // Setelah bayar: stok berkurang & saldo kedua stan bertambah net_tenant_amount
        $ayamGeprek->refresh();
        $esTeh->refresh();
        $this->assertSame($initialGeprekStock - 2, $ayamGeprek->stock);
        $this->assertSame($initialEsTehStock - 2, $esTeh->stock);

        $buRiniTenant = Tenant::query()->findOrFail($ayamGeprek->tenant_id);
        $segerBarTenant = Tenant::query()->findOrFail($esTeh->tenant_id);
        $this->assertSame(34200, $buRiniTenant->current_balance); // 36.000 - 5% (1.800)
        $this->assertSame(9500, $segerBarTenant->current_balance); // 10.000 - 5% (500)

        // Isolasi policy: Seger Bar tidak boleh membatalkan pesanan Dapur Bu Rini (termasuk dengan reason pendek)
        $this->actingAs($segerBarOwner, 'sanctum')
            ->postJson("/api/v1/tenant/orders/{$buRiniSub->id}/cancel", [
                'reason' => 'abc',
            ])
            ->assertForbidden();

        $this->actingAs($segerBarOwner, 'sanctum')
            ->postJson("/api/v1/tenant/orders/{$buRiniSub->id}/cancel", [
                'reason' => 'Coba batalkan pesanan stan lain',
            ])
            ->assertForbidden();

        Event::fake([TenantOrderCancelled::class, RefundStatusUpdated::class, MenuStockUpdated::class]);

        // Dapur Bu Rini membatalkan sub-ordernya karena bahan habis mendadak
        $this->actingAs($buRiniOwner, 'sanctum')
            ->postJson("/api/v1/tenant/orders/{$buRiniSub->id}/cancel", [
                'reason' => 'Bahan ayam geprek habis mendadak',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'cancelled')
            ->assertJsonPath('data.refund.status', 'approved')
            ->assertJsonPath('data.refund.amount', 36000);

        // Verifikasi broadcast events
        Event::assertDispatched(TenantOrderCancelled::class);
        Event::assertDispatched(RefundStatusUpdated::class);
        Event::assertDispatched(MenuStockUpdated::class);

        // Verifikasi: stok Bu Rini kembali, stok Seger Bar tetap terpotong
        $ayamGeprek->refresh();
        $esTeh->refresh();
        $this->assertSame($initialGeprekStock, $ayamGeprek->stock);
        $this->assertSame($initialEsTehStock - 2, $esTeh->stock);

        // Stock movement order_cancelled tercatat untuk Ayam Geprek
        $this->assertTrue(
            StockMovement::query()
                ->where('menu_id', $ayamGeprek->id)
                ->where('tenant_order_id', $buRiniSub->id)
                ->where('reason', StockMovementReason::OrderCancelled)
                ->where('change_qty', 2)
                ->exists(),
        );

        // Verifikasi ledger refund_debit & saldo Bu Rini kembali 0; saldo Seger Bar tetap 9.500
        $buRiniTenant->refresh();
        $segerBarTenant->refresh();
        $this->assertSame(0, $buRiniTenant->current_balance);
        $this->assertSame(9500, $segerBarTenant->current_balance);

        $refundLedger = TenantWalletLedger::query()
            ->where('tenant_order_id', $buRiniSub->id)
            ->where('entry_type', LedgerEntryType::RefundDebit)
            ->first();
        $this->assertNotNull($refundLedger);
        $this->assertSame(-34200, $refundLedger->amount);
        $this->assertSame(0, $refundLedger->balance_after);

        // Verifikasi rekap keuangan Bu Rini: komisi order batal tidak dihitung, refund = gross Rp36.000, net = Rp0
        $today = now('Asia/Jakarta')->format('Y-m-d');
        $this->actingAs($buRiniOwner, 'sanctum')
            ->getJson("/api/v1/tenant/finance/summary?date_from={$today}&date_to={$today}")
            ->assertOk()
            ->assertJsonPath('data.summary.gross_sales_amount', 36000)
            ->assertJsonPath('data.summary.commission_amount', 0)
            ->assertJsonPath('data.summary.refund_deduction_amount', 36000)
            ->assertJsonPath('data.summary.net_sales_amount', 0)
            ->assertJsonPath('data.summary.current_balance', 0);

        // Master order: payment_status = partially_refunded, overall_status = in_progress
        $order->refresh();
        $segerBarSub->refresh();
        $this->assertSame(OrderPaymentStatus::PartiallyRefunded, $order->payment_status);
        $this->assertSame(OrderOverallStatus::InProgress, $order->overall_status);
        $this->assertSame(TenantOrderStatus::Received, $segerBarSub->status);

        // Seger Bar tetap bisa memproses pesanannya sampai picked_up!
        $this->actingAs($segerBarOwner, 'sanctum')
            ->patchJson("/api/v1/tenant/orders/{$segerBarSub->id}/status", ['status' => 'cooking'])
            ->assertOk();
        $this->actingAs($segerBarOwner, 'sanctum')
            ->patchJson("/api/v1/tenant/orders/{$segerBarSub->id}/status", ['status' => 'ready'])
            ->assertOk();
        $this->actingAs($segerBarOwner, 'sanctum')
            ->postJson("/api/v1/tenant/orders/{$segerBarSub->id}/verify-pickup", [
                'pickup_code' => $segerBarSub->pickup_code,
            ])
            ->assertOk();

        // Setelah Seger Bar selesai diambil, overall_status master order menjadi completed!
        $order->refresh();
        $this->assertSame(OrderOverallStatus::Completed, $order->overall_status);
    }

    public function test_student_refund_request_and_admin_approval_rejection_and_processing_flows(): void
    {
        $admin = User::query()->where('email', 'admin@eatsy.id')->firstOrFail();
        $student1 = User::query()->where('username', 'mhs1')->firstOrFail();
        $student2 = User::query()->where('username', 'mhs2')->firstOrFail();
        $segerBarOwner = User::query()->where('email', 'sari@tenant.com')->firstOrFail();

        $ayamGeprek = Menu::query()->where('name', 'Ayam Geprek Sambal Bawang')->firstOrFail(); // 18.000
        $esTeh = Menu::query()->where('name', 'Es Teh Lemon')->firstOrFail(); // 5.000
        $initialGeprekStock = $ayamGeprek->stock;

        // Checkout & bayar lunas 2 stan
        $checkoutRes = $this->actingAs($student1, 'sanctum')
            ->withHeader('Idempotency-Key', 'partial-refund-student-001')
            ->postJson('/api/v1/checkout', [
                'order_type' => 'self_order',
                'table_number' => '02',
                'pickup_mode' => 'asap',
                'items' => [
                    ['menu_id' => $ayamGeprek->id, 'quantity' => 1],
                    ['menu_id' => $esTeh->id, 'quantity' => 1],
                ],
            ])
            ->assertCreated();

        $orderId = (int) $checkoutRes->json('data.id');
        $paymentId = (int) $checkoutRes->json('data.payment.id');

        $this->actingAs($student1, 'sanctum')
            ->postJson("/api/v1/payments/{$paymentId}/simulate", ['outcome' => 'paid'])
            ->assertOk();

        /** @var Order $order */
        $order = Order::query()->with('tenantOrders')->findOrFail($orderId);
        /** @var TenantOrder $buRiniSub */
        $buRiniSub = $order->tenantOrders->firstWhere('tenant_id', $ayamGeprek->tenant_id);
        /** @var TenantOrder $segerBarSub */
        $segerBarSub = $order->tenantOrders->firstWhere('tenant_id', $esTeh->tenant_id);

        // Mahasiswa lain tidak boleh mengajukan pembatalan pesanan mhs1 -> 403 (termasuk saat reason pendek)
        $this->actingAs($student2, 'sanctum')
            ->postJson("/api/v1/orders/sub/{$buRiniSub->id}/refund-request", [
                'reason' => 'abc',
            ])
            ->assertForbidden();

        $this->actingAs($student2, 'sanctum')
            ->postJson("/api/v1/orders/sub/{$buRiniSub->id}/refund-request", [
                'reason' => 'Bukan milik saya',
            ])
            ->assertForbidden();

        // 1. mhs1 mengajukan pembatalan untuk Bu Rini (masih received) -> 201 requested
        $req1 = $this->actingAs($student1, 'sanctum')
            ->postJson("/api/v1/orders/sub/{$buRiniSub->id}/refund-request", [
                'reason' => 'Salah pilih menu utama',
            ])
            ->assertCreated()
            ->assertJsonPath('data.status', 'requested')
            ->assertJsonPath('data.amount', 18000);

        $refund1Id = (int) $req1->json('data.id');

        // Pengajuan duplikat pada sub-order sama ditolak 409
        $this->actingAs($student1, 'sanctum')
            ->postJson("/api/v1/orders/sub/{$buRiniSub->id}/refund-request", [
                'reason' => 'Coba ajukan lagi',
            ])
            ->assertStatus(409)
            ->assertJsonPath('error_code', 'REFUND_ALREADY_EXISTS');

        // 2. Ubah status Seger Bar menjadi cooking -> mhs1 tidak boleh lagi ajukan pembatalan (422)
        $this->actingAs($segerBarOwner, 'sanctum')
            ->patchJson("/api/v1/tenant/orders/{$segerBarSub->id}/status", ['status' => 'cooking'])
            ->assertOk();

        $this->actingAs($student1, 'sanctum')
            ->postJson("/api/v1/orders/sub/{$segerBarSub->id}/refund-request", [
                'reason' => 'Batal minumannya',
            ])
            ->assertStatus(422)
            ->assertJsonPath('error_code', 'REFUND_NOT_ELIGIBLE');

        // 3. Admin melihat daftar pengajuan refund
        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/v1/admin/refunds')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $refund1Id)
            ->assertJsonPath('data.0.status', 'requested');

        // 4. Admin menyetujui refund Bu Rini -> otomatis batalkan sub-order, restock, & debit ledger
        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/v1/admin/refunds/{$refund1Id}", ['status' => 'approved'])
            ->assertOk()
            ->assertJsonPath('data.status', 'approved');

        $buRiniSub->refresh();
        $ayamGeprek->refresh();
        $buRiniTenant = Tenant::query()->findOrFail($ayamGeprek->tenant_id);
        $this->assertSame(TenantOrderStatus::Cancelled, $buRiniSub->status);
        $this->assertSame($initialGeprekStock, $ayamGeprek->stock);
        $this->assertSame(0, $buRiniTenant->current_balance);

        // 5. Admin menandai dana selesai dikembalikan (processed) -> tidak boleh double-debit / double-restock!
        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/v1/admin/refunds/{$refund1Id}", ['status' => 'processed'])
            ->assertOk()
            ->assertJsonPath('data.status', RefundStatus::Processed->value);

        $ayamGeprek->refresh();
        $buRiniTenant->refresh();
        $this->assertSame($initialGeprekStock, $ayamGeprek->stock);
        $this->assertSame(0, $buRiniTenant->current_balance);
        $this->assertSame(
            1,
            TenantWalletLedger::query()
                ->where('tenant_order_id', $buRiniSub->id)
                ->where('entry_type', LedgerEntryType::RefundDebit)
                ->count(),
        );

        // 6. Test alur reject oleh admin pada order baru -> sub-order tetap received & saldo tidak berubah
        $checkout2 = $this->actingAs($student1, 'sanctum')
            ->withHeader('Idempotency-Key', 'partial-refund-reject-001')
            ->postJson('/api/v1/checkout', [
                'order_type' => 'self_order',
                'pickup_mode' => 'asap',
                'items' => [['menu_id' => $esTeh->id, 'quantity' => 1]],
            ])
            ->assertCreated();

        $this->actingAs($student1, 'sanctum')
            ->postJson('/api/v1/payments/'.$checkout2->json('data.payment.id').'/simulate', ['outcome' => 'paid'])
            ->assertOk();

        $sub2Id = (int) $checkout2->json('data.tenant_orders.0.id');
        $refund2Res = $this->actingAs($student1, 'sanctum')
            ->postJson("/api/v1/orders/sub/{$sub2Id}/refund-request", [
                'reason' => 'Berubah pikiran saja',
            ])
            ->assertCreated();

        $refund2Id = (int) $refund2Res->json('data.id');
        $segerBarBeforeReject = Tenant::query()->findOrFail($esTeh->tenant_id)->current_balance;

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/v1/admin/refunds/{$refund2Id}", ['status' => 'rejected'])
            ->assertOk()
            ->assertJsonPath('data.status', 'rejected');

        $sub2 = TenantOrder::query()->findOrFail($sub2Id);
        $this->assertSame(TenantOrderStatus::Received, $sub2->status);
        $this->assertSame($segerBarBeforeReject, Tenant::query()->findOrFail($esTeh->tenant_id)->current_balance);
    }
}
