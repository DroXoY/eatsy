import { useMemo, useState } from "react";
import { RequestSettlementModal } from "@/features/finance/RequestSettlementModal";
import {
  useRequestTenantSettlement,
  useTenantFinanceSummary,
  useTenantSettlements,
} from "@/features/finance/useTenantFinance";
import { Icon } from "@/shared/components/Icon";
import { EmptyState, ErrorState } from "@/shared/components/States";
import { formatRupiah } from "@/shared/utils/format";
import {
  formatShortDate,
  formatShortDateTime,
  LEDGER_ENTRY_META,
  SETTLEMENT_STATUS_META,
} from "@/shared/utils/order";
import { formatCommissionPercent } from "@/shared/utils/schedule";

type FinanceTab = "daily" | "ledger" | "settlements";

function formatLocalDateInput(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getDateOffset(daysBack: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysBack);
  return formatLocalDateInput(d);
}

export function TenantFinancePage() {
  const todayStr = useMemo(() => formatLocalDateInput(new Date()), []);
  const [dateFrom, setDateFrom] = useState<string>(() => getDateOffset(6));
  const [dateTo, setDateTo] = useState<string>(todayStr);
  const [activeTab, setActiveTab] = useState<FinanceTab>("daily");
  const [requestModalOpen, setRequestModalOpen] = useState(false);

  const {
    data: summaryData,
    isLoading: loadingSummary,
    isError: summaryError,
    error: summaryErrorObj,
    refetch: refetchSummary,
  } = useTenantFinanceSummary({ date_from: dateFrom, date_to: dateTo });

  const {
    data: settlementData,
    isLoading: loadingSettlements,
    refetch: refetchSettlements,
  } = useTenantSettlements();
  const requestSettlement = useRequestTenantSettlement();

  const applyPreset = (daysBack: number) => {
    setDateFrom(getDateOffset(daysBack));
    setDateTo(todayStr);
  };

  if (loadingSummary && !summaryData) {
    return (
      <main className="space-y-5">
        <div className="h-44 animate-pulse rounded-[28px] bg-sand/70" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div className="h-28 animate-pulse rounded-2xl bg-white" key={idx} />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-[24px] bg-white" />
      </main>
    );
  }

  if (summaryError || !summaryData) {
    return (
      <main>
        <ErrorState
          message={
            summaryErrorObj instanceof Error
              ? summaryErrorObj.message
              : "Gagal memuat laporan keuangan stan."
          }
          onRetry={() => void refetchSummary()}
        />
      </main>
    );
  }

  const { tenant, summary, daily_recap: dailyRecap, ledgers } = summaryData;
  const settlements = settlementData?.settlements ?? [];

  return (
    <main className="space-y-6">
      <section className="rounded-[28px] bg-espresso p-5 text-white sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-honey">
              <Icon name="wallet" size={13} />
              Keuangan & Settlement · Komisi {formatCommissionPercent(tenant.commission_rate_bps)}
            </span>
            <h1 className="mt-3 text-2xl font-extrabold tracking-[-0.04em] sm:text-3xl">
              Rekap Penjualan · {tenant.name}
            </h1>
            <p className="mt-1 text-xs font-medium text-white/70">
              {tenant.bank_name && tenant.bank_account_number
                ? `Rekening tujuan: ${tenant.bank_name} ${tenant.bank_account_number} a.n. ${tenant.bank_account_name ?? tenant.name}`
                : "Rekening tujuan pencairan belum diatur. Hubungi admin kantin untuk melengkapi."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            <button
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-honey px-5 text-xs font-extrabold text-espresso transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-55"
              disabled={summary.available_balance <= 0}
              onClick={() => setRequestModalOpen(true)}
              type="button"
            >
              <Icon name="wallet" size={15} />
              Ajukan Pencairan
            </button>

            <button
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 text-xs font-extrabold text-white transition hover:bg-white/20"
              onClick={() => {
                void refetchSummary();
                void refetchSettlements();
              }}
              type="button"
            >
              <Icon name="refresh" size={15} />
              Perbarui data
            </button>
          </div>
        </div>

        {/* Filter Rentang Tanggal */}
        <div className="mt-5 flex flex-wrap items-end gap-2.5 border-t border-white/12 pt-4">
          <div className="flex flex-wrap gap-1.5">
            <button
              className={`min-h-9 rounded-full px-3.5 text-xs font-extrabold transition ${
                dateFrom === todayStr && dateTo === todayStr
                  ? "bg-honey text-espresso"
                  : "bg-white/10 text-white/80 hover:bg-white/20"
              }`}
              onClick={() => applyPreset(0)}
              type="button"
            >
              Hari ini
            </button>
            <button
              className={`min-h-9 rounded-full px-3.5 text-xs font-extrabold transition ${
                dateFrom === getDateOffset(6) && dateTo === todayStr
                  ? "bg-honey text-espresso"
                  : "bg-white/10 text-white/80 hover:bg-white/20"
              }`}
              onClick={() => applyPreset(6)}
              type="button"
            >
              7 hari
            </button>
            <button
              className={`min-h-9 rounded-full px-3.5 text-xs font-extrabold transition ${
                dateFrom === getDateOffset(29) && dateTo === todayStr
                  ? "bg-honey text-espresso"
                  : "bg-white/10 text-white/80 hover:bg-white/20"
              }`}
              onClick={() => applyPreset(29)}
              type="button"
            >
              30 hari
            </button>
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-[11px] font-bold text-white/75">
              <span>Dari</span>
              <input
                className="min-h-9 rounded-xl border border-white/15 bg-white/10 px-2.5 text-xs font-bold text-white outline-none focus:border-honey"
                max={dateTo}
                onChange={(e) => setDateFrom(e.target.value)}
                type="date"
                value={dateFrom}
              />
            </label>
            <label className="flex items-center gap-1.5 text-[11px] font-bold text-white/75">
              <span>Sampai</span>
              <input
                className="min-h-9 rounded-xl border border-white/15 bg-white/10 px-2.5 text-xs font-bold text-white outline-none focus:border-honey"
                max={todayStr}
                min={dateFrom}
                onChange={(e) => setDateTo(e.target.value)}
                type="date"
                value={dateTo}
              />
            </label>
          </div>
        </div>
      </section>

      {/* Kartu Ringkasan KPI */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-[22px] bg-espresso p-5 text-white">
          <p className="text-xs font-bold text-white/65">Saldo siap dicairkan</p>
          <p className="mt-2 text-2xl font-black tabular-nums text-honey">
            {formatRupiah(summary.available_balance)}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-white/75">
            {summary.escrow_held_amount > 0
              ? `Tertahan di escrow: ${formatRupiah(summary.escrow_held_amount)} (menunggu diambil)`
              : summary.pending_settlement_amount > 0
                ? `Dalam antrean cair: ${formatRupiah(summary.pending_settlement_amount)}`
                : "Seluruh saldo selesai siap dicairkan admin"}
          </p>
          <p className="mt-0.5 text-[10px] font-medium text-white/50">
            Total saldo tercatat: {formatRupiah(summary.current_balance)}
          </p>
        </div>

        <div className="rounded-[22px] border border-espresso/8 bg-white p-5">
          <p className="text-xs font-bold text-ink-muted">Omzet kotor (Periode)</p>
          <p className="mt-2 text-2xl font-black tabular-nums text-espresso">
            {formatRupiah(summary.gross_sales_amount)}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-ink-muted">
            {summary.orders_count} pesanan · {summary.portions_sold} porsi terjual
          </p>
        </div>

        <div className="rounded-[22px] border border-espresso/8 bg-white p-5">
          <p className="text-xs font-bold text-ink-muted">Komisi & potongan refund</p>
          <p className="mt-2 text-2xl font-black tabular-nums text-danger">
            -{formatRupiah(summary.commission_amount + summary.refund_deduction_amount)}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-ink-muted">
            Komisi {formatRupiah(summary.commission_amount)} · Refund{" "}
            {formatRupiah(summary.refund_deduction_amount)}
          </p>
        </div>

        <div className="rounded-[22px] border border-espresso/8 bg-white p-5">
          <p className="text-xs font-bold text-ink-muted">Omzet bersih (Periode)</p>
          <p className="mt-2 text-2xl font-black tabular-nums text-status-ready-fg">
            {formatRupiah(summary.net_sales_amount)}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-ink-muted">
            Sudah dicairkan: {formatRupiah(summary.settlement_payout_amount)}
          </p>
        </div>
      </section>

      {/* Tabs: Rekap Harian / Mutasi Ledger / Riwayat Settlement */}
      <section className="rounded-[24px] border border-espresso/8 bg-white p-5">
        <div className="flex flex-wrap gap-2 border-b border-espresso/8 pb-4" role="tablist">
          {(
            [
              ["daily", `Rekap harian (${dailyRecap.length})`],
              ["ledger", `Mutasi ledger (${ledgers.length})`],
              ["settlements", `Pencairan dana (${settlements.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              aria-selected={activeTab === id}
              className={`min-h-10 rounded-full px-4 text-xs font-extrabold transition ${
                activeTab === id
                  ? "bg-espresso text-white"
                  : "border border-espresso/12 bg-cream text-ink-secondary hover:border-espresso/30"
              }`}
              key={id}
              onClick={() => setActiveTab(id)}
              role="tab"
              type="button"
            >
              {label}
            </button>
          ))}
        </div>

        {activeTab === "daily" && (
          <div className="mt-4">
            {dailyRecap.length === 0 ? (
              <EmptyState
                description="Belum ada penjualan tercatat pada rentang tanggal yang dipilih."
                eyebrow="Rekap harian"
                icon="calendar"
                title="Belum ada transaksi di periode ini"
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-espresso/10 text-[11px] font-extrabold uppercase tracking-wider text-ink-muted">
                      <th className="py-3 pr-3">Tanggal</th>
                      <th className="px-3 py-3 text-right">Order</th>
                      <th className="px-3 py-3 text-right">Porsi</th>
                      <th className="px-3 py-3 text-right">Omzet Kotor</th>
                      <th className="px-3 py-3 text-right">Komisi</th>
                      <th className="px-3 py-3 text-right">Potongan Refund</th>
                      <th className="py-3 pl-3 text-right">Omzet Bersih</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-espresso/8">
                    {dailyRecap.map((row) => (
                      <tr className="hover:bg-cream/60" key={row.date}>
                        <td className="py-3 pr-3 font-extrabold text-espresso">
                          {formatShortDate(row.date)}
                        </td>
                        <td className="px-3 py-3 text-right font-bold tabular-nums text-espresso">
                          {row.orders_count}
                        </td>
                        <td className="px-3 py-3 text-right font-bold tabular-nums text-ink-secondary">
                          {row.portions_sold}
                        </td>
                        <td className="px-3 py-3 text-right font-bold tabular-nums text-espresso">
                          {formatRupiah(row.gross_amount)}
                        </td>
                        <td className="px-3 py-3 text-right font-bold tabular-nums text-status-cooking-fg">
                          -{formatRupiah(row.commission_amount)}
                        </td>
                        <td className="px-3 py-3 text-right font-bold tabular-nums text-danger">
                          {row.refund_deduction_amount > 0
                            ? `-${formatRupiah(row.refund_deduction_amount)}`
                            : "Rp0"}
                        </td>
                        <td className="py-3 pl-3 text-right font-black tabular-nums text-status-ready-fg">
                          {formatRupiah(row.net_amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === "ledger" && (
          <div className="mt-4">
            {ledgers.length === 0 ? (
              <EmptyState
                description="Belum ada mutasi buku besar (ledger) pada periode tanggal yang dipilih."
                eyebrow="Buku Besar"
                icon="wallet"
                title="Belum ada mutasi saldo"
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-espresso/10 text-[11px] font-extrabold uppercase tracking-wider text-ink-muted">
                      <th className="py-3 pr-3">Waktu</th>
                      <th className="px-3 py-3">Jenis Mutasi</th>
                      <th className="px-3 py-3">Keterangan</th>
                      <th className="px-3 py-3 text-right">Nominal</th>
                      <th className="py-3 pl-3 text-right">Saldo Akhir</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-espresso/8">
                    {ledgers.map((entry) => {
                      const entryMeta = LEDGER_ENTRY_META[entry.entry_type];
                      const isPositive = entry.amount >= 0;
                      return (
                        <tr className="hover:bg-cream/60" key={entry.id}>
                          <td className="py-3 pr-3 font-semibold text-ink-muted">
                            {formatShortDateTime(entry.created_at)}
                          </td>
                          <td className="px-3 py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${entryMeta.badgeClass}`}
                            >
                              {entryMeta.label}
                            </span>
                          </td>
                          <td className="px-3 py-3 font-bold text-espresso">{entry.description}</td>
                          <td
                            className={`px-3 py-3 text-right font-black tabular-nums ${
                              isPositive ? "text-status-ready-fg" : "text-danger"
                            }`}
                          >
                            {isPositive ? "+" : "-"}
                            {formatRupiah(Math.abs(entry.amount))}
                          </td>
                          <td className="py-3 pl-3 text-right font-bold tabular-nums text-espresso">
                            {formatRupiah(entry.balance_after)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === "settlements" && (
          <div className="mt-4">
            {loadingSettlements ? (
              <div className="h-40 animate-pulse rounded-2xl bg-cream" />
            ) : settlements.length === 0 ? (
              <EmptyState
                actionLabel={
                  summary.available_balance > 0 ? "Ajukan pencairan sekarang" : undefined
                }
                description="Ajukan pencairan saldo siap cair ke rekening stan, lalu pantau status proses dan bukti transfer dari pengelola kantin di sini."
                eyebrow="Settlement"
                icon="wallet"
                onAction={
                  summary.available_balance > 0 ? () => setRequestModalOpen(true) : undefined
                }
                title="Belum ada riwayat pencairan"
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-espresso/10 text-[11px] font-extrabold uppercase tracking-wider text-ink-muted">
                      <th className="py-3 pr-3">Kode</th>
                      <th className="px-3 py-3">Periode</th>
                      <th className="px-3 py-3 text-right">Nominal Cair</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="py-3 pl-3">Referensi Transfer</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-espresso/8">
                    {settlements.map((item) => {
                      const statusMeta = SETTLEMENT_STATUS_META[item.status];
                      return (
                        <tr className="hover:bg-cream/60" key={item.id}>
                          <td className="py-3 pr-3">
                            <p className="font-extrabold text-espresso">{item.settlement_code}</p>
                            <p className="mt-0.5 text-[11px] font-medium text-ink-muted">
                              {formatShortDateTime(item.created_at)}
                            </p>
                          </td>
                          <td className="px-3 py-3 font-semibold text-ink-secondary">
                            {formatShortDate(item.period_start)} – {formatShortDate(item.period_end)}
                          </td>
                          <td className="px-3 py-3 text-right font-black tabular-nums text-espresso">
                            {formatRupiah(item.net_payout_amount)}
                          </td>
                          <td className="px-3 py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-extrabold ${statusMeta.badgeClass}`}
                            >
                              {statusMeta.label}
                            </span>
                          </td>
                          <td className="py-3 pl-3">
                            {item.proof_reference ? (
                              <div>
                                <p className="font-bold text-espresso">{item.proof_reference}</p>
                                {item.paid_at && (
                                  <p className="text-[11px] text-ink-muted">
                                    Cair {formatShortDateTime(item.paid_at)}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <span className="text-ink-subtle">Menunggu bukti transfer</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>
      <RequestSettlementModal
        availableBalance={summary.available_balance}
        bankAccountName={tenant.bank_account_name}
        bankAccountNumber={tenant.bank_account_number}
        bankName={tenant.bank_name}
        defaultPeriodEnd={dateTo}
        defaultPeriodStart={dateFrom}
        escrowHeldAmount={summary.escrow_held_amount}
        isOpen={requestModalOpen}
        isSubmitting={requestSettlement.isPending}
        onClose={() => setRequestModalOpen(false)}
        onSubmit={(payload) => {
          requestSettlement.mutate(payload, {
            onSuccess: () => {
              setRequestModalOpen(false);
              setActiveTab("settlements");
            },
          });
        }}
        pendingSettlementAmount={summary.pending_settlement_amount}
        todayStr={todayStr}
      />
    </main>
  );
}
