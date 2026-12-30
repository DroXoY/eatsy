<?php

declare(strict_types=1);

namespace Tests\Feature\Api\V1;

use App\Contracts\PaymentGatewayInterface;
use App\Enums\LedgerEntryType;
use App\Events\OrderPaymentConfirmed;
use App\Events\TenantOrderCreated;
use App\Models\Menu;
use App\Models\Payment;
use App\Models\Tenant;
use App\Models\TenantWalletLedger;
use App\Models\User;
use Database\Seeders\InitialDataSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

final class PaymentWebhookAndSplitTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(InitialDataSeeder::class);
    }

    public function test_signed_webhook_splits_balance_accurately_and_handles_replay_idempotently(): void
    {
        Event::fake([OrderPaymentConfirmed::class, TenantOrderCreated::class]);

        $student = User::query()->where('username', 'mhs1')->firstOrFail();
        $ayamGeprek = Menu::query()->where('name', 'Ayam Geprek Sambal Bawang')->firstOrFail(); // Dapur Bu Rini (5% bps=500), Rp18.000
        $esTeh = Menu::query()->where('name', 'Es Teh Lemon')->firstOrFail(); // Seger Bar (5% bps=500), Rp5.000

        $checkoutRes = $this->actingAs($student, 'sanctum')
            ->withHeader('Idempotency-Key', 'split-test-001')
            ->postJson('/api/v1/checkout', [
                'items' => [
                    ['menu_id' => $ayamGeprek->id, 'quantity' => 2], // subtotal 36.000 -> komisi 1.800 -> net 34.200
                    ['menu_id' => $esTeh->id, 'quantity' => 2], // subtotal 10.000 -> komisi 500 -> net 9.500
                ],
            ])
            ->assertCreated();

        $externalRef = (string) $checkoutRes->json('data.payment.external_reference');
        $totalAmount = (int) $checkoutRes->json('data.total_amount'); // 46.000 + 1.000 = 47.000

        $webhookBody = (string) json_encode([
            'external_reference' => $externalRef,
            'status' => 'paid',
            'amount' => $totalAmount,
        ], JSON_THROW_ON_ERROR);

        // 1. Signature tidak valid -> ditolak 400
        $this->call(
            'POST',
            '/api/v1/webhooks/payment',
            [],
            [],
            [],
            [
                'CONTENT_TYPE' => 'application/json',
                'HTTP_ACCEPT' => 'application/json',
                'HTTP_X_SIGNATURE' => 'invalid-hmac-signature',
            ],
            $webhookBody,
        )->assertStatus(400)
            ->assertJsonPath('error_code', 'INVALID_WEBHOOK_SIGNATURE');

        // 2. Signature HMAC valid -> sukses split payment & broadcast KDS
        /** @var PaymentGatewayInterface $gateway */
        $gateway = $this->app->make(PaymentGatewayInterface::class);
        $validSignature = $gateway->signWebhookPayload($webhookBody);

        $firstWebhook = $this->call(
            'POST',
            '/api/v1/webhooks/payment',
            [],
            [],
            [],
            [
                'CONTENT_TYPE' => 'application/json',
                'HTTP_ACCEPT' => 'application/json',
                'HTTP_X_SIGNATURE' => $validSignature,
            ],
            $webhookBody,
        );

        $firstWebhook->assertOk()
            ->assertJsonPath('data.processed', true)
            ->assertJsonPath('data.order.payment_status', 'paid')
            ->assertJsonPath('data.order.overall_status', 'in_progress');

        $buRini = Tenant::query()->where('slug', 'dapur-bu-rini')->firstOrFail();
        $segerBar = Tenant::query()->where('slug', 'seger-bar')->firstOrFail();

        $this->assertSame(34200, $buRini->current_balance);
        $this->assertSame(9500, $segerBar->current_balance);

        // 2 stan x (escrow_credit + commission_debit) = 4 baris ledger
        $this->assertSame(4, TenantWalletLedger::query()->count());
        $this->assertSame(
            34200,
            (int) TenantWalletLedger::query()->where('tenant_id', $buRini->id)->sum('amount'),
        );
        $this->assertSame(
            9500,
            (int) TenantWalletLedger::query()->where('tenant_id', $segerBar->id)->sum('amount'),
        );
        $this->assertTrue(
            TenantWalletLedger::query()
                ->where('tenant_id', $buRini->id)
                ->where('entry_type', LedgerEntryType::CommissionDebit)
                ->where('amount', -1800)
                ->exists(),
        );

        Event::assertDispatched(OrderPaymentConfirmed::class, 1);
        Event::assertDispatched(TenantOrderCreated::class, 2);

        // 3. Replay webhook yang sama -> idempotent, saldo & jumlah baris ledger tidak bertambah!
        $replayWebhook = $this->call(
            'POST',
            '/api/v1/webhooks/payment',
            [],
            [],
            [],
            [
                'CONTENT_TYPE' => 'application/json',
                'HTTP_ACCEPT' => 'application/json',
                'HTTP_X_SIGNATURE' => $validSignature,
            ],
            $webhookBody,
        );

        $replayWebhook->assertOk()
            ->assertJsonPath('data.processed', false);

        $this->assertSame(34200, $buRini->refresh()->current_balance);
        $this->assertSame(9500, $segerBar->refresh()->current_balance);
        $this->assertSame(4, TenantWalletLedger::query()->count());
    }

    public function test_local_payment_simulator_supports_paid_and_expired_restock(): void
    {
        $student = User::query()->where('username', 'mhs1')->firstOrFail();
        $mieAyam = Menu::query()->where('name', 'Mie Ayam Pangsit')->firstOrFail(); // stock 4
        $initialStock = $mieAyam->stock;

        $res = $this->actingAs($student, 'sanctum')
            ->withHeader('Idempotency-Key', 'sim-expired-001')
            ->postJson('/api/v1/checkout', [
                'items' => [['menu_id' => $mieAyam->id, 'quantity' => 2]],
            ])
            ->assertCreated();

        $paymentId = (int) $res->json('data.payment.id');
        $this->assertSame($initialStock - 2, $mieAyam->refresh()->stock);

        // Simulasi expired -> stok harus kembali utuh
        $this->actingAs($student, 'sanctum')
            ->postJson("/api/v1/payments/{$paymentId}/simulate", ['outcome' => 'expired'])
            ->assertOk()
            ->assertJsonPath('data.processed', true)
            ->assertJsonPath('data.order.payment_status', 'expired')
            ->assertJsonPath('data.order.overall_status', 'cancelled');

        $this->assertSame($initialStock, $mieAyam->refresh()->stock);
        $this->assertSame('expired', Payment::query()->findOrFail($paymentId)->status->value);
    }
}
