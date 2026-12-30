<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\LedgerEntryType;
use App\Enums\SettlementStatus;
use App\Events\OrderActivityLogged;
use App\Exceptions\DomainException;
use App\Models\Settlement;
use App\Models\Tenant;
use App\Models\TenantWalletLedger;
use App\Models\User;
use App\Support\SafeBroadcast;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

final class SettlementService
{
    public function __construct(
        private readonly EscrowBalanceService $escrowBalanceService,
    ) {}

    /**
     * Daftar riwayat pencairan dana milik satu tenant (PBI-16).
     *
     * @return array{
     *     tenant: Tenant,
     *     escrow_held_amount: int,
     *     pending_settlement_amount: int,
     *     available_balance: int,
     *     settlements: Collection<int, Settlement>
     * }
     */
    public function listForTenant(Tenant $tenant): array
    {
        $tenant->refresh();

        $settlements = Settlement::query()
            ->with(['tenant', 'approver'])
            ->where('tenant_id', $tenant->id)
            ->latest('id')
            ->limit(50)
            ->get();

        $escrowHeldAmount = $this->escrowBalanceService->heldAmountForTenant($tenant->id);
        $pendingAmount = (int) $settlements
            ->whereIn('status', [SettlementStatus::Pending, SettlementStatus::Processing])
            ->sum('net_payout_amount');

        return [
            'tenant' => $tenant,
            'escrow_held_amount' => $escrowHeldAmount,
            'pending_settlement_amount' => $pendingAmount,
            'available_balance' => $this->escrowBalanceService->computeAvailableBalance(
                $tenant->current_balance,
                $escrowHeldAmount,
                $pendingAmount,
            ),
            'settlements' => $settlements,
        ];
    }

    /**
     * Daftar pencairan dana lintas tenant + ringkasan saldo tersedia untuk Panel Admin (PBI-16).
     *
     * @return array{
     *     settlements: Collection<int, Settlement>,
     *     tenants: list<array<string, mixed>>
     * }
     */
    public function listForAdmin(?int $tenantId = null, ?string $status = null): array
    {
        $query = Settlement::query()
            ->with(['tenant', 'approver'])
            ->latest('id');

        if ($tenantId !== null && $tenantId > 0) {
            $query->where('tenant_id', $tenantId);
        }

        if ($status !== null && trim($status) !== '') {
            $parsedStatus = SettlementStatus::tryFrom(trim($status));
            if ($parsedStatus !== null) {
                $query->where('status', $parsedStatus->value);
            }
        }

        $settlements = $query->limit(100)->get();

        $escrowHeldByTenant = $this->escrowBalanceService->heldAmountsByTenant();

        $pendingByTenant = Settlement::query()
            ->selectRaw('tenant_id, SUM(net_payout_amount) as pending_sum')
            ->whereIn('status', [SettlementStatus::Pending->value, SettlementStatus::Processing->value])
            ->groupBy('tenant_id')
            ->pluck('pending_sum', 'tenant_id');

        $tenants = Tenant::query()
            ->orderBy('name')
            ->get()
            ->map(function (Tenant $tenant) use ($escrowHeldByTenant, $pendingByTenant): array {
                $escrowHeld = (int) ($escrowHeldByTenant[$tenant->id] ?? 0);
                $pending = (int) ($pendingByTenant[$tenant->id] ?? 0);

                return [
                    'id' => $tenant->id,
                    'name' => $tenant->name,
                    'initials' => $tenant->initials,
                    'badge_color' => $tenant->badge_color,
                    'is_active' => $tenant->is_active,
                    'current_balance' => $tenant->current_balance,
                    'escrow_held_amount' => $escrowHeld,
                    'pending_settlement_amount' => $pending,
                    'available_balance' => $this->escrowBalanceService->computeAvailableBalance(
                        $tenant->current_balance,
                        $escrowHeld,
                        $pending,
                    ),
                    'bank_name' => $tenant->bank_name,
                    'bank_account_number' => $tenant->bank_account_number,
                    'bank_account_name' => $tenant->bank_account_name,
                ];
            })
            ->values()
            ->all();

        return [
            'settlements' => $settlements,
            'tenants' => $tenants,
        ];
    }

    /**
     * Admin membuat pengajuan/jadwal pencairan dana baru untuk satu tenant secara atomik.
     *
     * @param  array{
     *     tenant_id: int,
     *     period_start: string,
     *     period_end: string,
     *     net_payout_amount?: int|null,
     *     proof_reference?: string|null
     * }  $data
     */
    public function createSettlement(User $admin, array $data): Settlement
    {
        return $this->createPendingSettlement(
            tenantId: (int) $data['tenant_id'],
            periodStartRaw: $data['period_start'],
            periodEndRaw: $data['period_end'],
            requestedAmountRaw: isset($data['net_payout_amount']) && $data['net_payout_amount'] !== null
                ? (int) $data['net_payout_amount']
                : null,
            proofReferenceRaw: $data['proof_reference'] ?? null,
            approver: $admin,
            requireBankAccount: false,
            activityType: 'settlement_created',
        );
    }

    /**
     * Pemilik tenant mengajukan pencairan dana dari saldo siap cair stannya sendiri (status awal pending).
     *
     * @param  array{
     *     period_start?: string|null,
     *     period_end?: string|null,
     *     net_payout_amount?: int|null
     * }  $data
     */
    public function requestByTenant(Tenant $tenant, array $data): Settlement
    {
        $timezone = (string) config('eatsy.canteen_timezone', 'Asia/Jakarta');
        $today = CarbonImmutable::now($timezone)->format('Y-m-d');

        $periodStartRaw = isset($data['period_start']) && trim((string) $data['period_start']) !== ''
            ? trim((string) $data['period_start'])
            : $today;
        $periodEndRaw = isset($data['period_end']) && trim((string) $data['period_end']) !== ''
            ? trim((string) $data['period_end'])
            : $today;

        return $this->createPendingSettlement(
            tenantId: $tenant->id,
            periodStartRaw: $periodStartRaw,
            periodEndRaw: $periodEndRaw,
            requestedAmountRaw: isset($data['net_payout_amount']) && $data['net_payout_amount'] !== null
                ? (int) $data['net_payout_amount']
                : null,
            proofReferenceRaw: null,
            approver: null,
            requireBankAccount: true,
            activityType: 'settlement_requested',
        );
    }

    private function createPendingSettlement(
        int $tenantId,
        string $periodStartRaw,
        string $periodEndRaw,
        ?int $requestedAmountRaw,
        ?string $proofReferenceRaw,
        ?User $approver,
        bool $requireBankAccount,
        string $activityType,
    ): Settlement {
        $timezone = (string) config('eatsy.canteen_timezone', 'Asia/Jakarta');
        $appTimezone = (string) config('app.timezone', 'UTC');

        $periodStart = CarbonImmutable::parse($periodStartRaw, $timezone)->startOfDay();
        $periodEnd = CarbonImmutable::parse($periodEndRaw, $timezone)->startOfDay();

        if ($periodStart->greaterThan($periodEnd)) {
            throw new DomainException('Tanggal awal periode tidak boleh lebih besar dari tanggal akhir.', 422, 'INVALID_DATE_RANGE');
        }

        $startUtc = $periodStart->startOfDay()->setTimezone($appTimezone);
        $endUtc = $periodEnd->endOfDay()->setTimezone($appTimezone);

        return DB::transaction(function () use (
            $tenantId,
            $periodStart,
            $periodEnd,
            $startUtc,
            $endUtc,
            $requestedAmountRaw,
            $proofReferenceRaw,
            $approver,
            $requireBankAccount,
            $activityType,
        ): Settlement {
            /** @var Tenant $tenant */
            $tenant = Tenant::query()
                ->whereKey($tenantId)
                ->lockForUpdate()
                ->firstOrFail();

            if ($requireBankAccount && (
                $tenant->bank_name === null || trim($tenant->bank_name) === ''
                || $tenant->bank_account_number === null || trim($tenant->bank_account_number) === ''
            )) {
                throw new DomainException(
                    'Rekening tujuan pencairan belum diatur. Hubungi pengelola kantin untuk melengkapi rekening bank/e-wallet stan.',
                    422,
                    'BANK_ACCOUNT_REQUIRED',
                );
            }

            $escrowHeld = $this->escrowBalanceService->heldAmountForTenant($tenant->id, lockForUpdate: true);

            $pendingReserved = (int) Settlement::query()
                ->where('tenant_id', $tenant->id)
                ->whereIn('status', [SettlementStatus::Pending->value, SettlementStatus::Processing->value])
                ->lockForUpdate()
                ->sum('net_payout_amount');

            $availableBalance = $this->escrowBalanceService->computeAvailableBalance(
                $tenant->current_balance,
                $escrowHeld,
                $pendingReserved,
            );

            if ($availableBalance <= 0) {
                $reasonMessage = $escrowHeld > 0 && $tenant->current_balance > 0
                    ? sprintf(
                        'Saldo %s sebesar Rp%s masih tertahan di escrow karena pesanan belum diambil mahasiswa.',
                        $tenant->name,
                        number_format($escrowHeld, 0, ',', '.'),
                    )
                    : "Saldo siap cair {$tenant->name} adalah Rp0 (atau seluruh saldo sedang dalam antrean pencairan).";

                throw new DomainException(
                    $reasonMessage,
                    422,
                    'INSUFFICIENT_BALANCE',
                );
            }

            $periodLedgers = TenantWalletLedger::query()
                ->where('tenant_id', $tenant->id)
                ->whereBetween('created_at', [$startUtc, $endUtc])
                ->get(['entry_type', 'amount']);

            $grossAmount = 0;
            $commissionAmount = 0;
            $refundDeduction = 0;

            foreach ($periodLedgers as $ledger) {
                match ($ledger->entry_type) {
                    LedgerEntryType::EscrowCredit => $grossAmount += $ledger->amount,
                    LedgerEntryType::CommissionDebit => $commissionAmount += abs($ledger->amount),
                    LedgerEntryType::RefundDebit => $refundDeduction += abs($ledger->amount),
                    default => null,
                };
            }

            $periodNet = max(0, $grossAmount - $commissionAmount - $refundDeduction);
            $periodEscrowHeld = $this->escrowBalanceService->heldAmountForTenantInRange(
                $tenant->id,
                $startUtc,
                $endUtc,
                lockForUpdate: true,
            );

            $periodSettled = (int) Settlement::query()
                ->where('tenant_id', $tenant->id)
                ->whereIn('status', [
                    SettlementStatus::Pending->value,
                    SettlementStatus::Processing->value,
                    SettlementStatus::Paid->value,
                ])
                ->whereDate('period_start', '<=', $periodEnd->format('Y-m-d'))
                ->whereDate('period_end', '>=', $periodStart->format('Y-m-d'))
                ->lockForUpdate()
                ->sum('net_payout_amount');

            $periodAvailable = max(0, $periodNet - $periodEscrowHeld - $periodSettled);
            $maxWithdrawable = min($availableBalance, $periodAvailable);
            $periodLabel = $periodStart->format('Y-m-d') === $periodEnd->format('Y-m-d')
                ? $periodStart->format('d/m/Y')
                : $periodStart->format('d/m/Y').'–'.$periodEnd->format('d/m/Y');

            if ($maxWithdrawable <= 0) {
                if ($periodNet <= 0) {
                    $periodMsg = "Tidak ada pendapatan bersih dari transaksi pada periode {$periodLabel}.";
                } elseif ($periodEscrowHeld > 0 && ($periodNet - $periodSettled) > 0) {
                    $periodMsg = sprintf(
                        'Pendapatan periode %s sebesar Rp%s masih tertahan di escrow karena pesanan belum diambil mahasiswa.',
                        $periodLabel,
                        number_format($periodEscrowHeld, 0, ',', '.'),
                    );
                } else {
                    $periodMsg = "Seluruh saldo siap cair dari periode {$periodLabel} sudah dicairkan atau sedang dalam antrean pencairan.";
                }

                throw new DomainException($periodMsg, 422, 'INSUFFICIENT_BALANCE');
            }

            $requestedAmount = $requestedAmountRaw !== null
                ? $requestedAmountRaw
                : $maxWithdrawable;

            if ($requestedAmount <= 0) {
                throw new DomainException('Nominal pencairan dana harus lebih dari Rp0.', 422, 'INVALID_PAYOUT_AMOUNT');
            }

            if ($requestedAmount > $maxWithdrawable) {
                $exceedMsg = $periodAvailable < $availableBalance
                    ? sprintf(
                        'Nominal pencairan (Rp%s) melebihi saldo siap cair pada periode %s (Rp%s).',
                        number_format($requestedAmount, 0, ',', '.'),
                        $periodLabel,
                        number_format($periodAvailable, 0, ',', '.'),
                    )
                    : sprintf(
                        'Nominal pencairan (Rp%s) melebihi saldo tersedia %s (Rp%s).',
                        number_format($requestedAmount, 0, ',', '.'),
                        $tenant->name,
                        number_format($availableBalance, 0, ',', '.'),
                    );

                throw new DomainException(
                    $exceedMsg,
                    422,
                    'INSUFFICIENT_BALANCE',
                );
            }

            $now = CarbonImmutable::now();
            $settlement = Settlement::query()->create([
                'tenant_id' => $tenant->id,
                'settlement_code' => $this->generateUniqueCode($now),
                'period_start' => $periodStart->format('Y-m-d'),
                'period_end' => $periodEnd->format('Y-m-d'),
                'gross_amount' => max($grossAmount, $requestedAmount),
                'commission_amount' => $commissionAmount,
                'refund_deduction_amount' => $refundDeduction,
                'net_payout_amount' => $requestedAmount,
                'status' => SettlementStatus::Pending,
                'proof_reference' => $proofReferenceRaw !== null && trim($proofReferenceRaw) !== ''
                    ? trim($proofReferenceRaw)
                    : null,
                'approved_by' => $approver?->id,
            ]);

            $adminEvent = new OrderActivityLogged(
                activityType: $activityType,
                orderCode: $settlement->settlement_code,
                tenantName: $tenant->name,
                status: $settlement->status->value,
                totalAmount: $settlement->net_payout_amount,
                timestamp: $now->toIso8601String(),
            );

            DB::afterCommit(function () use ($adminEvent): void {
                SafeBroadcast::dispatch($adminEvent);
            });

            return $settlement->load(['tenant', 'approver']);
        });
    }

    /**
     * Memperbarui status pencairan dana (pending -> processing -> paid/failed).
     * Saat menjadi paid, catat settlement_payout di ledger & kurangi tenants.current_balance secara atomik & idempoten.
     */
    public function updateStatus(
        User $admin,
        Settlement $settlement,
        SettlementStatus $targetStatus,
        ?string $proofReference = null,
    ): Settlement {
        return DB::transaction(function () use ($admin, $settlement, $targetStatus, $proofReference): Settlement {
            /** @var Settlement $locked */
            $locked = Settlement::query()
                ->whereKey($settlement->id)
                ->lockForUpdate()
                ->firstOrFail();

            // Idempotency guard: replay PATCH status=paid pada settlement yang sudah paid
            if ($locked->status === SettlementStatus::Paid && $targetStatus === SettlementStatus::Paid) {
                return $locked->load(['tenant', 'approver']);
            }

            if (! $locked->status->canTransitionTo($targetStatus)) {
                throw new DomainException(
                    "Status settlement tidak dapat diubah dari {$locked->status->label()} ke {$targetStatus->label()}.",
                    409,
                    'INVALID_SETTLEMENT_TRANSITION',
                );
            }

            /** @var Tenant $tenant */
            $tenant = Tenant::query()
                ->whereKey($locked->tenant_id)
                ->lockForUpdate()
                ->firstOrFail();

            $now = CarbonImmutable::now();
            $cleanProof = $proofReference !== null && trim($proofReference) !== ''
                ? trim($proofReference)
                : $locked->proof_reference;

            if ($targetStatus === SettlementStatus::Paid) {
                if ($cleanProof === null || $cleanProof === '') {
                    throw new DomainException(
                        'Nomor referensi / bukti transfer wajib diisi saat menandai settlement sudah dicairkan.',
                        422,
                        'PROOF_REFERENCE_REQUIRED',
                    );
                }

                $alreadyDebited = TenantWalletLedger::query()
                    ->where('settlement_id', $locked->id)
                    ->where('entry_type', LedgerEntryType::SettlementPayout)
                    ->exists();

                if (! $alreadyDebited) {
                    $escrowHeld = $this->escrowBalanceService->heldAmountForTenant($tenant->id, lockForUpdate: true);
                    $releasedBalance = $this->escrowBalanceService->computeAvailableBalance(
                        $tenant->current_balance,
                        $escrowHeld,
                    );

                    if ($releasedBalance < $locked->net_payout_amount) {
                        throw new DomainException(
                            sprintf(
                                'Saldo siap cair %s (Rp%s) tidak mencukupi untuk mencairkan Rp%s (dana tertahan escrow: Rp%s).',
                                $tenant->name,
                                number_format($releasedBalance, 0, ',', '.'),
                                number_format($locked->net_payout_amount, 0, ',', '.'),
                                number_format($escrowHeld, 0, ',', '.'),
                            ),
                            422,
                            'INSUFFICIENT_BALANCE',
                        );
                    }

                    $balanceAfter = $tenant->current_balance - $locked->net_payout_amount;

                    TenantWalletLedger::query()->create([
                        'tenant_id' => $tenant->id,
                        'settlement_id' => $locked->id,
                        'entry_type' => LedgerEntryType::SettlementPayout,
                        'amount' => -$locked->net_payout_amount,
                        'balance_after' => $balanceAfter,
                        'description' => "Pencairan dana {$locked->settlement_code} ({$cleanProof})",
                        'created_at' => $now,
                    ]);

                    $tenant->current_balance = $balanceAfter;
                    $tenant->save();
                }

                $locked->paid_at = $now;
            }

            $locked->status = $targetStatus;
            $locked->proof_reference = $cleanProof;
            $locked->approved_by = $admin->id;
            $locked->save();

            $adminEvent = new OrderActivityLogged(
                activityType: 'settlement_updated',
                orderCode: $locked->settlement_code,
                tenantName: $tenant->name,
                status: $locked->status->value,
                totalAmount: $locked->net_payout_amount,
                timestamp: $now->toIso8601String(),
            );

            DB::afterCommit(function () use ($adminEvent): void {
                SafeBroadcast::dispatch($adminEvent);
            });

            return $locked->refresh()->load(['tenant', 'approver']);
        });
    }

    private function generateUniqueCode(CarbonImmutable $now): string
    {
        $prefix = 'STL-'.$now->format('Ymd').'-';

        for ($attempt = 0; $attempt < 10; $attempt++) {
            $candidate = $prefix.strtoupper(Str::random(4));
            if (! Settlement::query()->where('settlement_code', $candidate)->exists()) {
                return $candidate;
            }
        }

        return $prefix.strtoupper(Str::random(6));
    }
}
