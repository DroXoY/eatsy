import { type FormEvent, useEffect, useState } from "react";
import { useTenantFinanceSummary } from "@/features/finance/useTenantFinance";
import type { RequestTenantSettlementPayload } from "@/services/financeApi";
import { Icon } from "@/shared/components/Icon";
import { ModalOverlay } from "@/shared/components/ModalOverlay";
import { formatRupiah } from "@/shared/utils/format";

interface RequestSettlementModalProps {
  isOpen: boolean;
  isSubmitting: boolean;
  availableBalance: number;
  escrowHeldAmount: number;
  pendingSettlementAmount: number;
  bankName: string | null;
  bankAccountNumber: string | null;
  bankAccountName: string | null;
  defaultPeriodStart: string;
  defaultPeriodEnd: string;
  todayStr: string;
  onClose: () => void;
  onSubmit: (payload: RequestTenantSettlementPayload) => void;
}

export function RequestSettlementModal({
  isOpen,
  isSubmitting,
  availableBalance,
  escrowHeldAmount,
  pendingSettlementAmount,
  bankName,
  bankAccountNumber,
  bankAccountName,
  defaultPeriodStart,
  defaultPeriodEnd,
  todayStr,
  onClose,
  onSubmit,
}: RequestSettlementModalProps) {
  const [periodStart, setPeriodStart] = useState(defaultPeriodStart);
  const [periodEnd, setPeriodEnd] = useState(defaultPeriodEnd);
  const [amount, setAmount] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const hasBankAccount = Boolean(bankName?.trim() && bankAccountNumber?.trim());
  const validDateRange = Boolean(periodStart && periodEnd && periodStart <= periodEnd);

  const { data: periodSummaryData, isFetching: fetchingPeriod } = useTenantFinanceSummary(
    { date_from: periodStart, date_to: periodEnd },
    { enabled: isOpen && validDateRange },
  );

  const periodSummary = periodSummaryData?.summary;
  const periodAvailableBalance = validDateRange
    ? (periodSummary?.period_available_balance ?? 0)
    : 0;
  const periodEscrowHeld = periodSummary?.period_escrow_held_amount ?? 0;
  const periodSettled = periodSummary?.period_settled_amount ?? 0;
  const periodNetSales = periodSummary?.net_sales_amount ?? 0;

  useEffect(() => {
    if (!isOpen) return;
    setPeriodStart(defaultPeriodStart);
    setPeriodEnd(defaultPeriodEnd);
    setErrorMessage(null);
  }, [isOpen, defaultPeriodStart, defaultPeriodEnd]);

  // Sinkronkan nominal otomatis tiap kali rentang periode atau hasil perhitungan periode berubah
  useEffect(() => {
    if (!isOpen || fetchingPeriod || !periodSummary) return;
    const maxForPeriod = periodSummary.period_available_balance ?? 0;
    setAmount(maxForPeriod > 0 ? String(maxForPeriod) : "");
    setErrorMessage(null);
  }, [isOpen, fetchingPeriod, periodSummary, periodStart, periodEnd]);

  if (!isOpen) return null;

  const parsedAmount = Math.floor(Number(amount) || 0);
  const halfAmount = Math.floor(periodAvailableBalance / 2);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!hasBankAccount) {
      setErrorMessage(
        "Rekening tujuan belum diatur. Hubungi admin kantin untuk melengkapi rekening bank/e-wallet.",
      );
      return;
    }
    if (!validDateRange) {
      setErrorMessage("Tanggal mulai periode tidak boleh lebih besar dari tanggal akhir.");
      return;
    }
    if (periodAvailableBalance <= 0) {
      setErrorMessage("Tidak ada saldo siap cair dari transaksi pada periode yang dipilih.");
      return;
    }
    if (parsedAmount < 1) {
      setErrorMessage("Nominal pencairan dana minimal Rp1.");
      return;
    }
    if (parsedAmount > periodAvailableBalance) {
      setErrorMessage(
        `Nominal melebihi saldo siap cair periode terpilih (${formatRupiah(periodAvailableBalance)}).`,
      );
      return;
    }
    setErrorMessage(null);
    onSubmit({
      period_start: periodStart,
      period_end: periodEnd,
      net_payout_amount: parsedAmount,
    });
  };

  return (
    <ModalOverlay
      closeOnBackdrop={!isSubmitting}
      isOpen={isOpen}
      labelledBy="tenant-request-settlement-title"
      onClose={onClose}
      panelClassName="max-w-md"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.13em] text-chili">
            Pencairan Dana Stan
          </p>
          <h2
            className="mt-1 text-xl font-extrabold tracking-[-0.03em] text-espresso"
            id="tenant-request-settlement-title"
          >
            Ajukan Pencairan Dana
          </h2>
        </div>
        <button
          aria-label="Tutup modal pengajuan pencairan"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-cream-soft text-espresso transition hover:bg-honey-soft"
          onClick={onClose}
          type="button"
        >
          <Icon name="close" size={18} />
        </button>
      </div>

      <form className="mt-4 space-y-4" onSubmit={handleSubmit}>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              className="block text-xs font-extrabold text-ink-secondary"
              htmlFor="tenant-stl-start"
            >
              Periode Mulai
            </label>
            <input
              className="mt-1.5 min-h-11 w-full rounded-2xl border border-espresso/14 bg-cream-input px-3 text-xs font-bold text-espresso outline-none focus:border-espresso"
              id="tenant-stl-start"
              max={periodEnd}
              onChange={(e) => {
                setPeriodStart(e.target.value);
                setErrorMessage(null);
              }}
              required
              type="date"
              value={periodStart}
            />
          </div>
          <div>
            <label
              className="block text-xs font-extrabold text-ink-secondary"
              htmlFor="tenant-stl-end"
            >
              Periode Akhir
            </label>
            <input
              className="mt-1.5 min-h-11 w-full rounded-2xl border border-espresso/14 bg-cream-input px-3 text-xs font-bold text-espresso outline-none focus:border-espresso"
              id="tenant-stl-end"
              max={todayStr}
              min={periodStart}
              onChange={(e) => {
                setPeriodEnd(e.target.value);
                setErrorMessage(null);
              }}
              required
              type="date"
              value={periodEnd}
            />
          </div>
        </div>

        <div className="space-y-2 rounded-2xl bg-cream p-3.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-ink-muted">Saldo siap cair (Periode ini)</span>
            <span
              className={`text-base font-black tabular-nums ${
                periodAvailableBalance > 0 ? "text-status-ready-fg" : "text-ink-muted"
              }`}
            >
              {fetchingPeriod ? "Menghitung..." : formatRupiah(periodAvailableBalance)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted">
            <span>Total saldo siap cair (semua periode)</span>
            <span className="font-bold tabular-nums text-espresso">
              {formatRupiah(availableBalance)}
            </span>
          </div>

          {escrowHeldAmount > 0 && (
            <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted">
              <span>Tertahan di escrow (belum diambil)</span>
              <span className="font-bold tabular-nums">{formatRupiah(escrowHeldAmount)}</span>
            </div>
          )}

          {pendingSettlementAmount > 0 && (
            <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted">
              <span>Sedang dalam antrean pencairan</span>
              <span className="font-bold tabular-nums">
                {formatRupiah(pendingSettlementAmount)}
              </span>
            </div>
          )}

          <div className="border-t border-espresso/8 pt-2 text-[11px] font-semibold text-ink-secondary">
            {hasBankAccount ? (
              <span>
                Rekening tujuan:{" "}
                <strong className="text-espresso">
                  {bankName} {bankAccountNumber}
                </strong>{" "}
                ({bankAccountName ?? "-"})
              </span>
            ) : (
              <span className="font-bold text-danger">
                Rekening tujuan belum diatur. Hubungi admin kantin terlebih dahulu.
              </span>
            )}
          </div>
        </div>

        {!fetchingPeriod && validDateRange && periodSummary && periodAvailableBalance <= 0 && (
          <p className="rounded-xl bg-status-received-bg p-3 text-xs font-bold text-danger" role="alert">
            {periodNetSales <= 0
              ? "Tidak ada pendapatan transaksi pada rentang periode yang dipilih."
              : periodEscrowHeld > 0 && periodNetSales - periodSettled > 0
                ? `Pendapatan pada periode ini (${formatRupiah(periodEscrowHeld)}) masih tertahan di escrow sampai pesanan diambil mahasiswa.`
                : "Seluruh saldo siap cair dari periode ini sudah dicairkan atau sedang dalam antrean pencairan."}
          </p>
        )}

        <div>
          <div className="flex items-center justify-between gap-2">
            <label
              className="text-xs font-extrabold text-ink-secondary"
              htmlFor="tenant-stl-amount"
            >
              Nominal Pencairan (IDR)
            </label>
            {periodAvailableBalance > 0 && !fetchingPeriod && (
              <div className="flex gap-1.5">
                {halfAmount >= 1000 && (
                  <button
                    className="rounded-full bg-cream-soft px-2.5 py-1 text-[11px] font-extrabold text-espresso transition hover:bg-honey-soft"
                    onClick={() => {
                      setAmount(String(halfAmount));
                      setErrorMessage(null);
                    }}
                    type="button"
                  >
                    50%
                  </button>
                )}
                <button
                  className="rounded-full bg-honey-soft px-2.5 py-1 text-[11px] font-extrabold text-espresso transition hover:bg-honey"
                  onClick={() => {
                    setAmount(String(periodAvailableBalance));
                    setErrorMessage(null);
                  }}
                  type="button"
                >
                  Tarik semua
                </button>
              </div>
            )}
          </div>
          <input
            className="mt-1.5 min-h-12 w-full rounded-2xl border border-espresso/14 bg-cream-input px-3.5 text-base font-black tabular-nums text-espresso outline-none focus:border-espresso disabled:opacity-55"
            disabled={fetchingPeriod || periodAvailableBalance <= 0}
            id="tenant-stl-amount"
            max={periodAvailableBalance}
            min={1}
            onChange={(e) => {
              setAmount(e.target.value);
              setErrorMessage(null);
            }}
            placeholder={
              periodAvailableBalance > 0
                ? "Masukkan nominal pencairan"
                : "Rp0 pada periode terpilih"
            }
            required
            type="number"
            value={amount}
          />
        </div>

        {errorMessage && (
          <p className="rounded-xl bg-status-received-bg p-3 text-xs font-bold text-danger" role="alert">
            {errorMessage}
          </p>
        )}

        <p className="text-[11px] font-medium leading-4 text-ink-muted">
          Pengajuan akan masuk ke Panel Admin dengan status <strong>Menunggu diproses</strong>.
          Saldo baru terpotong saat admin menyelesaikan transfer & mengunggah bukti transfer.
        </p>

        <div className="flex gap-2 pt-1">
          <button
            className="min-h-11 flex-1 rounded-full border border-espresso/14 bg-white text-xs font-extrabold text-ink-secondary transition hover:bg-cream"
            disabled={isSubmitting}
            onClick={onClose}
            type="button"
          >
            Batal
          </button>
          <button
            className="min-h-11 flex-1 rounded-full bg-espresso text-xs font-extrabold text-white transition hover:bg-espresso-hover disabled:cursor-not-allowed disabled:opacity-55"
            disabled={
              isSubmitting ||
              fetchingPeriod ||
              !validDateRange ||
              periodAvailableBalance <= 0 ||
              !hasBankAccount
            }
            type="submit"
          >
            {isSubmitting ? "Mengirim..." : "Kirim Pengajuan"}
          </button>
        </div>
      </form>
    </ModalOverlay>
  );
}
