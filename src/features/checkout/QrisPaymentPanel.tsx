import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Icon } from "@/shared/components/Icon";
import type { OrderDetail, PaymentStatus } from "@/shared/types/api";
import { formatRupiah } from "@/shared/utils/format";
import { formatCountdown, getRemainingSeconds } from "@/shared/utils/order";

interface QrisPaymentPanelProps {
  order: OrderDetail;
  isRealtimeConnected: boolean;
  isSimulating: boolean;
  onSimulate: (outcome: Extract<PaymentStatus, "paid" | "failed" | "expired">) => void;
  onRefresh: () => void;
}

export function QrisPaymentPanel({
  order,
  isRealtimeConnected,
  isSimulating,
  onSimulate,
  onRefresh,
}: QrisPaymentPanelProps) {
  const payment = order.payment;
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() =>
    payment ? getRemainingSeconds(payment.expires_at) : 0,
  );
  const hasTriggeredExpiryRefreshRef = useRef(false);

  useEffect(() => {
    hasTriggeredExpiryRefreshRef.current = false;

    if (!payment || payment.status !== "pending") {
      setRemainingSeconds(0);
      return;
    }

    const tick = () => {
      const next = getRemainingSeconds(payment.expires_at);
      setRemainingSeconds(next);
      if (next === 0 && !hasTriggeredExpiryRefreshRef.current) {
        hasTriggeredExpiryRefreshRef.current = true;
        onRefresh();
      }
    };

    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [payment, onRefresh]);

  if (!payment) {
    return null;
  }

  const isLowTime = remainingSeconds > 0 && remainingSeconds < 120;
  const isExpiredOrFailed =
    payment.status === "expired" ||
    payment.status === "failed" ||
    order.payment_status === "expired" ||
    order.payment_status === "failed";

  return (
    <section
      aria-live="polite"
      className="rounded-[28px] border border-espresso/8 bg-white p-6 shadow-[0_18px_50px_rgba(75,33,24,0.08)]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-honey-soft text-espresso">
            <Icon name="qr" size={18} />
          </span>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-chili">
              QRIS Dinamis · 1× Bayar
            </p>
            <p className="text-sm font-extrabold text-espresso">{order.order_code}</p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-cream-soft px-3 py-1 text-[11px] font-bold text-ink-secondary">
          <span
            className={`h-2 w-2 rounded-full ${
              isRealtimeConnected ? "bg-status-ready-fg" : "bg-honey"
            }`}
          />
          {isRealtimeConnected ? "Live WS" : "Auto-sync"}
        </span>
      </div>

      <div className="mt-5 rounded-[22px] bg-cream p-5 text-center">
        <p className="text-xs font-bold text-ink-muted">Total tagihan gabungan</p>
        <p className="mt-1 text-3xl font-black tabular-nums tracking-[-0.03em] text-espresso">
          {formatRupiah(payment.amount)}
        </p>

        {payment.status === "pending" && (
          <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-xs font-extrabold shadow-xs">
            <Icon
              className={isLowTime ? "text-chili" : "text-espresso"}
              name="clock"
              size={15}
            />
            <span className="text-ink-muted">Batas bayar:</span>
            <span
              className={`tabular-nums font-black ${
                isLowTime ? "text-chili" : "text-espresso"
              }`}
            >
              {formatCountdown(remainingSeconds)}
            </span>
          </div>
        )}

        <div className="mt-5 flex justify-center">
          <div
            className={`rounded-[22px] border-2 bg-white p-4 shadow-sm ${
              isExpiredOrFailed
                ? "border-danger/20 opacity-45 grayscale"
                : "border-espresso/10"
            }`}
          >
            <QRCodeSVG
              bgColor="#ffffff"
              fgColor="#4b2118"
              includeMargin={false}
              level="M"
              size={212}
              value={payment.qris_payload}
            />
          </div>
        </div>

        <p className="mt-3 font-mono text-[11px] font-semibold text-ink-muted">
          Ref: {payment.external_reference}
        </p>
      </div>

      {isExpiredOrFailed ? (
        <div
          className="mt-5 rounded-2xl border border-danger/20 bg-status-received-bg p-4 text-center"
          role="alert"
        >
          <p className="text-sm font-extrabold text-danger">
            {payment.status === "expired"
              ? "Waktu pembayaran QRIS telah habis"
              : "Pembayaran QRIS gagal diproses"}
          </p>
          <p className="mt-1 text-xs font-semibold text-ink-secondary">
            Stok menu yang sempat dipesan sudah dikembalikan otomatis ke katalog kantin.
          </p>
        </div>
      ) : payment.status === "paid" ? (
        <div className="mt-5 rounded-2xl bg-status-ready-bg p-4 text-center text-status-ready-fg">
          <p className="text-sm font-extrabold">Pembayaran berhasil dikonfirmasi!</p>
          <p className="mt-1 text-xs font-semibold">
            Mengalihkan ke halaman pelacakan status pesanan...
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          <p className="text-center text-xs font-medium leading-5 text-ink-muted">
            Scan kode QRIS di atas lewat e-wallet/mobile banking. Halaman ini akan otomatis berpindah
            begitu pembayaran dikonfirmasi.
          </p>

          {payment.can_simulate && (
            <div className="rounded-2xl border border-dashed border-espresso/20 bg-honey-soft/55 p-4">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-espresso">
                Mode Demo Lokal (Simulasi Webhook QRIS)
              </p>
              <p className="mt-1 text-xs font-medium text-ink-warm">
                Gunakan tombol berikut untuk menguji konfirmasi lunas + split saldo ke KDS, atau
                simulasi gagal/kedaluwarsa + auto-restock.
              </p>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-espresso px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-espresso-hover disabled:opacity-60"
                  disabled={isSimulating}
                  onClick={() => onSimulate("paid")}
                  type="button"
                >
                  <Icon name="check" size={15} />
                  {isSimulating ? "Memproses..." : "Simulasikan Bayar Lunas"}
                </button>
                <button
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-danger/25 bg-white px-4 py-2.5 text-xs font-extrabold text-danger transition hover:bg-status-received-bg disabled:opacity-60"
                  disabled={isSimulating}
                  onClick={() => onSimulate("expired")}
                  type="button"
                >
                  <Icon name="close" size={15} />
                  Simulasikan Gagal / Expired
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
