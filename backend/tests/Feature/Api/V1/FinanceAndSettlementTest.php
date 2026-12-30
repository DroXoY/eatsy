<?php

declare(strict_types=1);

namespace Tests\Feature\Api\V1;

use App\Enums\LedgerEntryType;
use App\Models\Menu;
use App\Models\Tenant;
use App\Models\TenantWalletLedger;
use App\Models\User;
use Carbon\Carbon;
use Database\Seeders\InitialDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class FinanceAndSettlementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(InitialDataSeeder::class);
        Carbon::setTestNow(Carbon::create(2026, 12, 30, 11, 0, 0, 'Asia/Jakarta'));
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_tenant_finance_summary_and_admin_settlement_lifecycle_are_atomic_and_idempotent(): void
    {
        $admin = User::query()->where('email', 'admin@eatsy.id')->firstOrFail();
        $student = User::query()->where('username', 'mhs1')->firstOrFail();
        $buRiniOwner = User::query()->where('email', 'rini@tenant.com')->firstOrFail();
        $buRini = Tenant::query()->where('slug', 'dapur-bu-rini')->firstOrFail();
        $segerBarOwner = User::query()->where('email', 'sari@tenant.com')->firstOrFail();

        $ayamGeprek = Menu::query()->where('name', 'Ayam Geprek Sambal Bawang')->firstOrFail(); // 18.000 (komisi 5% = 900)
        $saltedEgg = Menu::query()->where('name', 'Chicken Salted Egg Rice')->firstOrFail(); // 22.000 (komisi 5% = 1.100)
        $esTeh = Menu::query()->where('name', 'Es Teh Lemon')->firstOrFail(); // 5.000 (komisi 5% = 250)

        // Buat & lunasi pesanan lintas 2 stan:
        // Bu Rini: 1× 18.000 + 1× 22.000 = 40.000 kotor, komisi 2.000, bersih = 38.000 (2 porsi)
        // Seger Bar: 2× 5.000 = 10.000 kotor, komisi 500, bersih = 9.500 (2 gelas)
        $checkoutRes = $this->actingAs($student, 'sanctum')
            ->withHeader('Idempotency-Key', 'finance-settlement-order-001')
            ->postJson('/api/v1/checkout', [
                'order_type' => 'self_order',
                'table_number' => '03',
                'pickup_mode' => 'asap',
                'items' => [
                    ['menu_id' => $ayamGeprek->id, 'quantity' => 1],
                    ['menu_id' => $saltedEgg->id, 'quantity' => 1],
                    ['menu_id' => $esTeh->id, 'quantity' => 2],
                ],
            ])
            ->assertCreated();

        $paymentId = (int) $checkoutRes->json('data.payment.id');
        $this->actingAs($student, 'sanctum')
            ->postJson("/api/v1/payments/{$paymentId}/simulate", ['outcome' => 'paid'])
            ->assertOk();

        // 1. Tepat setelah QRIS lunas (pesanan masih berstatus Diterima / belum diambil):
        //    Dana tercatat di buku besar (current_balance = 38.000), namun TERTAHAN di escrow (available_balance = 0).
        $summaryHeldRes = $this->actingAs($buRiniOwner, 'sanctum')
            ->getJson('/api/v1/tenant/finance/summary?date_from=2026-12-30&date_to=2026-12-30')
            ->assertOk();

        $summaryHeldRes
            ->assertJsonPath('data.summary.gross_sales_amount', 40000)
            ->assertJsonPath('data.summary.commission_amount', 2000)
            ->assertJsonPath('data.summary.refund_deduction_amount', 0)
            ->assertJsonPath('data.summary.net_sales_amount', 38000)
            ->assertJsonPath('data.summary.orders_count', 1)
            ->assertJsonPath('data.summary.portions_sold', 2)
            ->assertJsonPath('data.summary.current_balance', 38000)
            ->assertJsonPath('data.summary.escrow_held_amount', 38000)
            ->assertJsonPath('data.summary.available_balance', 0)
            ->assertJsonCount(1, 'data.daily_recap')
            ->assertJsonCount(2, 'data.ledgers'); // escrow_credit + commission_debit

        // Admin TIDAK boleh mencairkan dana saat pesanan masih tertahan di escrow (belum diambil)
        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/v1/admin/settlements', [
                'tenant_id' => $buRini->id,
                'period_start' => '2026-12-30',
                'period_end' => '2026-12-30',
                'net_payout_amount' => 30000,
            ])
            ->assertStatus(422)
            ->assertJsonPath('error_code', 'INSUFFICIENT_BALANCE');

        // 1b. Proses pesanan Bu Rini sampai selesai diambil (received -> cooking -> ready -> verify-pickup)
        $buRiniSubOrder = collect($checkoutRes->json('data.tenant_orders'))
            ->firstWhere('tenant_id', $buRini->id);
        $this->assertNotNull($buRiniSubOrder);
        $buRiniSubOrderId = (int) $buRiniSubOrder['id'];
        $buRiniPickupCode = (string) $buRiniSubOrder['pickup_code'];

        $this->actingAs($buRiniOwner, 'sanctum')
            ->patchJson("/api/v1/tenant/orders/{$buRiniSubOrderId}/status", ['status' => 'cooking'])
            ->assertOk();

        $this->actingAs($buRiniOwner, 'sanctum')
            ->patchJson("/api/v1/tenant/orders/{$buRiniSubOrderId}/status", ['status' => 'ready'])
            ->assertOk();

        // Status Ready (belum diambil) masih menahan dana di escrow
        $this->actingAs($buRiniOwner, 'sanctum')
            ->getJson('/api/v1/tenant/finance/summary?date_from=2026-12-30&date_to=2026-12-30')
            ->assertOk()
            ->assertJsonPath('data.summary.escrow_held_amount', 38000)
            ->assertJsonPath('data.summary.available_balance', 0);

        // Verifikasi pengambilan mahasiswa -> dana otomatis dilepas dari escrow ke saldo siap cair!
        $this->actingAs($buRiniOwner, 'sanctum')
            ->postJson("/api/v1/tenant/orders/{$buRiniSubOrderId}/verify-pickup", [
                'pickup_code' => $buRiniPickupCode,
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'picked_up');

        $this->actingAs($buRiniOwner, 'sanctum')
            ->getJson('/api/v1/tenant/finance/summary?date_from=2026-12-30&date_to=2026-12-30')
            ->assertOk()
            ->assertJsonPath('data.summary.current_balance', 38000)
            ->assertJsonPath('data.summary.escrow_held_amount', 0)
            ->assertJsonPath('data.summary.available_balance', 38000);

        // 2. Isolasi tenant: Seger Bar hanya melihat omzetnya sendiri (10.000, tertahan di escrow karena belum diambil)
        $this->actingAs($segerBarOwner, 'sanctum')
            ->getJson('/api/v1/tenant/finance/summary?date_from=2026-12-30&date_to=2026-12-30')
            ->assertOk()
            ->assertJsonPath('data.summary.gross_sales_amount', 10000)
            ->assertJsonPath('data.summary.current_balance', 9500)
            ->assertJsonPath('data.summary.escrow_held_amount', 9500)
            ->assertJsonPath('data.summary.available_balance', 0);

        // 3. Validasi otorisasi admin settlement
        $this->actingAs($buRiniOwner, 'sanctum')
            ->postJson('/api/v1/admin/settlements', [
                'tenant_id' => $buRini->id,
                'period_start' => '2026-12-30',
                'period_end' => '2026-12-30',
            ])
            ->assertForbidden();

        // 4. Tolak pencairan melebihi saldo tersedia (422 INSUFFICIENT_BALANCE)
        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/v1/admin/settlements', [
                'tenant_id' => $buRini->id,
                'period_start' => '2026-12-30',
                'period_end' => '2026-12-30',
                'net_payout_amount' => 50000,
            ])
            ->assertStatus(422)
            ->assertJsonPath('error_code', 'INSUFFICIENT_BALANCE');

        // 5. Buat settlement sebesar Rp30.000 (status pending) -> saldo belum dipotong, tapi available_balance tinggal Rp8.000
        $createRes = $this->actingAs($admin, 'sanctum')
            ->postJson('/api/v1/admin/settlements', [
                'tenant_id' => $buRini->id,
                'period_start' => '2026-12-30',
                'period_end' => '2026-12-30',
                'net_payout_amount' => 30000,
            ])
            ->assertCreated()
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.net_payout_amount', 30000);

        $settlementId = (int) $createRes->json('data.id');

        // Cegah double-booking pencairan melebihi sisa available_balance (Rp8.000)
        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/v1/admin/settlements', [
                'tenant_id' => $buRini->id,
                'period_start' => '2026-12-30',
                'period_end' => '2026-12-30',
                'net_payout_amount' => 10000,
            ])
            ->assertStatus(422)
            ->assertJsonPath('error_code', 'INSUFFICIENT_BALANCE');

        // 6. Transisi pending -> processing
        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/v1/admin/settlements/{$settlementId}", [
                'status' => 'processing',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'processing');

        // 7. Menandai paid tanpa proof_reference wajib ditolak 422 PROOF_REFERENCE_REQUIRED
        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/v1/admin/settlements/{$settlementId}", [
                'status' => 'paid',
            ])
            ->assertStatus(422)
            ->assertJsonPath('error_code', 'PROOF_REFERENCE_REQUIRED');

        // 8. Transisi processing -> paid dengan proof_reference
        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/v1/admin/settlements/{$settlementId}", [
                'status' => 'paid',
                'proof_reference' => 'TRF-BCA-20261230-001',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'paid')
            ->assertJsonPath('data.proof_reference', 'TRF-BCA-20261230-001');

        // Saldo Bu Rini berkurang atomik dari 38.000 -> 8.000, dan ada tepat 1 entri settlement_payout
        $buRini->refresh();
        $this->assertSame(8000, $buRini->current_balance);

        $payoutLedgers = TenantWalletLedger::query()
            ->where('settlement_id', $settlementId)
            ->where('entry_type', LedgerEntryType::SettlementPayout)
            ->get();
        $this->assertCount(1, $payoutLedgers);
        $this->assertSame(-30000, $payoutLedgers->first()->amount);
        $this->assertSame(8000, $payoutLedgers->first()->balance_after);

        // 9. Idempotency: panggilan ulang PATCH status=paid tidak boleh double-debit!
        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/v1/admin/settlements/{$settlementId}", [
                'status' => 'paid',
                'proof_reference' => 'TRF-BCA-20261230-001',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'paid');

        $buRini->refresh();
        $this->assertSame(8000, $buRini->current_balance);
        $this->assertSame(
            1,
            TenantWalletLedger::query()
                ->where('settlement_id', $settlementId)
                ->where('entry_type', LedgerEntryType::SettlementPayout)
                ->count(),
        );

        // 10. Transisi ilegal paid -> failed ditolak 409
        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/v1/admin/settlements/{$settlementId}", [
                'status' => 'failed',
            ])
            ->assertStatus(409)
            ->assertJsonPath('error_code', 'INVALID_SETTLEMENT_TRANSITION');

        // 11. Tenant melihat riwayat settlement & rekening tujuan di GET /api/v1/tenant/finance/settlements
        $this->actingAs($buRiniOwner, 'sanctum')
            ->getJson('/api/v1/tenant/finance/settlements')
            ->assertOk()
            ->assertJsonPath('data.tenant.current_balance', 8000)
            ->assertJsonPath('data.tenant.bank_name', 'BCA')
            ->assertJsonCount(1, 'data.settlements')
            ->assertJsonPath('data.settlements.0.status', 'paid')
            ->assertJsonPath('data.settlements.0.proof_reference', 'TRF-BCA-20261230-001');
    }

    public function test_tenant_can_request_settlement_with_balance_protection_and_admin_processes_it(): void
    {
        $admin = User::query()->where('email', 'admin@eatsy.id')->firstOrFail();
        $student = User::query()->where('username', 'mhs1')->firstOrFail();
        $buRiniOwner = User::query()->where('email', 'rini@tenant.com')->firstOrFail();
        $buRini = Tenant::query()->where('slug', 'dapur-bu-rini')->firstOrFail();
        $ayamGeprek = Menu::query()->where('name', 'Ayam Geprek Sambal Bawang')->firstOrFail(); // 18.000 -> net 17.100

        // Mahasiswa tidak boleh mengakses endpoint pengajuan pencairan tenant -> 403
        $this->actingAs($student, 'sanctum')
            ->postJson('/api/v1/tenant/finance/settlements', ['net_payout_amount' => 5000])
            ->assertForbidden();

        // Buat & lunasi pesanan agar saldo Bu Rini = Rp17.100
        $checkoutRes = $this->actingAs($student, 'sanctum')
            ->withHeader('Idempotency-Key', 'tenant-req-stl-001')
            ->postJson('/api/v1/checkout', [
                'order_type' => 'self_order',
                'pickup_mode' => 'asap',
                'items' => [['menu_id' => $ayamGeprek->id, 'quantity' => 1]],
            ])
            ->assertCreated();

        $paymentId = (int) $checkoutRes->json('data.payment.id');
        $this->actingAs($student, 'sanctum')
            ->postJson("/api/v1/payments/{$paymentId}/simulate", ['outcome' => 'paid'])
            ->assertOk();

        $subOrderId = (int) $checkoutRes->json('data.tenant_orders.0.id');
        $pickupCode = (string) $checkoutRes->json('data.tenant_orders.0.pickup_code');

        // 0. Selama pesanan belum diambil mahasiswa, dana masih tertahan di escrow -> pengajuan ditolak 422
        $this->actingAs($buRiniOwner, 'sanctum')
            ->postJson('/api/v1/tenant/finance/settlements', [
                'net_payout_amount' => 10000,
            ])
            ->assertStatus(422)
            ->assertJsonPath('error_code', 'INSUFFICIENT_BALANCE');

        // Selesaikan pesanan sampai picked_up agar dana Rp17.100 dilepas ke saldo siap cair
        $this->actingAs($buRiniOwner, 'sanctum')
            ->patchJson("/api/v1/tenant/orders/{$subOrderId}/status", ['status' => 'cooking'])
            ->assertOk();
        $this->actingAs($buRiniOwner, 'sanctum')
            ->patchJson("/api/v1/tenant/orders/{$subOrderId}/status", ['status' => 'ready'])
            ->assertOk();
        $this->actingAs($buRiniOwner, 'sanctum')
            ->postJson("/api/v1/tenant/orders/{$subOrderId}/verify-pickup", ['pickup_code' => $pickupCode])
            ->assertOk();

        // 1a. Pengajuan untuk periode yang tidak memiliki transaksi (20–25 Des) wajib ditolak 422
        $this->actingAs($buRiniOwner, 'sanctum')
            ->getJson('/api/v1/tenant/finance/summary?date_from=2026-12-20&date_to=2026-12-25')
            ->assertOk()
            ->assertJsonPath('data.summary.available_balance', 17100)
            ->assertJsonPath('data.summary.period_available_balance', 0);

        $this->actingAs($buRiniOwner, 'sanctum')
            ->postJson('/api/v1/tenant/finance/settlements', [
                'period_start' => '2026-12-20',
                'period_end' => '2026-12-25',
                'net_payout_amount' => 10000,
            ])
            ->assertStatus(422)
            ->assertJsonPath('error_code', 'INSUFFICIENT_BALANCE');

        // 1b. Pengajuan melebihi saldo tersedia (Rp17.100) ditolak 422 INSUFFICIENT_BALANCE
        $this->actingAs($buRiniOwner, 'sanctum')
            ->postJson('/api/v1/tenant/finance/settlements', [
                'net_payout_amount' => 20000,
            ])
            ->assertStatus(422)
            ->assertJsonPath('error_code', 'INSUFFICIENT_BALANCE');

        // 2. Pengajuan valid sebesar Rp10.000 -> 201 pending, approver null, saldo berjalan tetap Rp17.100
        $reqRes = $this->actingAs($buRiniOwner, 'sanctum')
            ->postJson('/api/v1/tenant/finance/settlements', [
                'period_start' => '2026-12-30',
                'period_end' => '2026-12-30',
                'net_payout_amount' => 10000,
            ])
            ->assertCreated()
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.net_payout_amount', 10000)
            ->assertJsonPath('data.approver', null);

        $settlementId = (int) $reqRes->json('data.id');
        $this->assertSame(17100, $buRini->refresh()->current_balance);

        // 3. Cegah double-booking melebihi sisa available_balance (Rp7.100)
        $this->actingAs($buRiniOwner, 'sanctum')
            ->postJson('/api/v1/tenant/finance/settlements', [
                'net_payout_amount' => 8000,
            ])
            ->assertStatus(422)
            ->assertJsonPath('error_code', 'INSUFFICIENT_BALANCE');

        // 4. Admin melihat pengajuan tenant dan menandainya lunas -> saldo dipotong tepat Rp10.000
        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/v1/admin/settlements')
            ->assertOk()
            ->assertJsonPath('data.settlements.0.id', $settlementId)
            ->assertJsonPath('data.settlements.0.status', 'pending');

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/v1/admin/settlements/{$settlementId}", [
                'status' => 'paid',
                'proof_reference' => 'TRF-BCA-TENANT-REQ-01',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'paid')
            ->assertJsonPath('data.approver.id', $admin->id);

        $this->assertSame(7100, $buRini->refresh()->current_balance);
    }
}
