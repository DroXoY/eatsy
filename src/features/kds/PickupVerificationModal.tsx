import { useEffect, useState } from "react";
import { Icon } from "@/shared/components/Icon";
import { ModalOverlay } from "@/shared/components/ModalOverlay";
import type { TenantOrder } from "@/shared/types/api";
import { formatRupiah } from "@/shared/utils/format";

interface PickupVerificationModalProps {
  order: TenantOrder | null;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onConfirm: (pickupCode: string) => void;
}

export function PickupVerificationModal({
  order,
  isSubmitting,
  errorMessage,
  onClose,
  onConfirm,
}: PickupVerificationModalProps) {
  const [codeInput, setCodeInput] = useState("");

  useEffect(() => {
    if (order) {
      setCodeInput("");
    }
  }, [order]);

  if (!order) return null;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!codeInput.trim()) return;
    onConfirm(codeInput.trim().toUpperCase());
  };

  return (
    <ModalOverlay
      closeOnBackdrop={!isSubmitting}
      isOpen={Boolean(order)}
      labelledBy="verify-pickup-title"
      onClose={onClose}
      panelClassName="max-w-md"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-chili">
            Verifikasi pengambilan
          </p>
            <h2
              className="mt-1 text-xl font-extrabold tracking-[-0.03em] text-espresso"
              id="verify-pickup-title"
            >
              Cocokkan kode mahasiswa
            </h2>
            <p className="mt-1 text-xs font-medium text-ink-muted">
              Minta mahasiswa menunjukkan bukti kode ambil di ponselnya agar pesanan tidak tertukar.
            </p>
          </div>
          <button
            aria-label="Tutup modal verifikasi"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-cream-soft text-espresso transition hover:bg-honey-soft"
            onClick={onClose}
            type="button"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="mt-4 rounded-2xl bg-cream p-4">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-ink-muted">Pemesan</span>
            <span className="font-extrabold text-espresso">
              {order.customer?.name ?? "Mahasiswa"}
              {order.customer?.nim ? ` (${order.customer.nim})` : ""}
            </span>
          </div>
          <ul className="mt-2.5 space-y-1 border-t border-espresso/8 pt-2.5 text-xs">
            {order.items.map((item) => (
              <li className="flex justify-between gap-2 text-ink-secondary" key={item.id}>
                <span className="font-bold text-espresso">
                  {item.quantity}× {item.menu_name}
                </span>
                <span className="font-bold tabular-nums">{formatRupiah(item.line_total)}</span>
              </li>
            ))}
          </ul>
        </div>

        <form className="mt-4 space-y-4" onSubmit={handleSubmit}>
          <div>
            <label
              className="block text-xs font-extrabold text-espresso"
              htmlFor="kds-pickup-code-input"
            >
              Masukkan kode pengambilan
            </label>
            <input
              autoComplete="off"
              autoFocus
              className="mt-1.5 h-14 w-full rounded-2xl border border-espresso/18 bg-cream-input px-4 text-center text-2xl font-black uppercase tracking-[0.14em] text-espresso outline-none placeholder:text-base placeholder:font-bold placeholder:tracking-normal placeholder:text-ink-subtle focus:border-espresso"
              id="kds-pickup-code-input"
              maxLength={16}
              onChange={(event) => setCodeInput(event.target.value.toUpperCase())}
              placeholder="Contoh: ES-254"
              required
              type="text"
              value={codeInput}
            />
            {errorMessage && (
              <p
                className="mt-2 flex items-center gap-1.5 rounded-xl bg-status-received-bg px-3 py-2 text-xs font-bold text-danger"
                role="alert"
              >
                <Icon name="warning" size={15} />
                {errorMessage}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              className="min-h-12 flex-1 rounded-full border border-espresso/15 bg-white px-4 text-xs font-extrabold text-ink-secondary transition hover:bg-cream-soft"
              disabled={isSubmitting}
              onClick={onClose}
              type="button"
            >
              Batal
            </button>
            <button
              className="flex min-h-12 flex-[1.4] items-center justify-center gap-2 rounded-full bg-espresso px-4 text-xs font-extrabold text-white transition hover:bg-espresso-hover disabled:cursor-not-allowed disabled:opacity-55"
              disabled={isSubmitting || codeInput.trim().length < 3}
              type="submit"
            >
              <Icon name="check" size={16} />
              {isSubmitting ? "Memverifikasi..." : "Konfirmasi Sudah Diambil"}
            </button>
          </div>
        </form>
    </ModalOverlay>
  );
}
