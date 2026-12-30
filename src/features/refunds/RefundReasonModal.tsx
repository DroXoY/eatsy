import { type FormEvent, useEffect, useState } from "react";
import { Icon } from "@/shared/components/Icon";
import { ModalOverlay } from "@/shared/components/ModalOverlay";
import { formatRupiah } from "@/shared/utils/format";

interface RefundReasonModalProps {
  isOpen: boolean;
  isSubmitting: boolean;
  eyebrow: string;
  title: string;
  description: string;
  amount: number;
  presets: readonly string[];
  confirmLabel: string;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}

export function RefundReasonModal({
  isOpen,
  isSubmitting,
  eyebrow,
  title,
  description,
  amount,
  presets,
  confirmLabel,
  onClose,
  onConfirm,
}: RefundReasonModalProps) {
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (isOpen) {
      setReason("");
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const trimmed = reason.trim();
  const isValid = trimmed.length >= 5;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!isValid) return;
    onConfirm(trimmed);
  };

  return (
    <ModalOverlay
      closeOnBackdrop={!isSubmitting}
      isOpen={isOpen}
      labelledBy="refund-reason-title"
      onClose={onClose}
      panelClassName="max-w-md"
    >
      <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.13em] text-chili">
              {eyebrow}
            </p>
            <h2
              className="mt-1 text-xl font-extrabold tracking-[-0.03em] text-espresso"
              id="refund-reason-title"
            >
              {title}
            </h2>
          </div>
          <button
            aria-label="Tutup modal pembatalan"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-cream-soft text-espresso transition hover:bg-honey-soft"
            onClick={onClose}
            type="button"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <p className="mt-2 text-xs font-medium leading-5 text-ink-secondary">{description}</p>

        <div className="mt-3 flex items-center justify-between rounded-2xl bg-status-received-bg px-4 py-3 text-xs">
          <span className="font-bold text-ink-warm">Nominal refund stan ini</span>
          <span className="text-sm font-black tabular-nums text-danger">
            {formatRupiah(amount)}
          </span>
        </div>

        <form className="mt-4 space-y-4" onSubmit={handleSubmit}>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.11em] text-ink-muted">
              Pilih alasan cepat
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {presets.map((preset) => (
                <button
                  className={`min-h-9 rounded-full border px-3 text-[11px] font-bold transition ${
                    reason === preset
                      ? "border-chili bg-status-received-bg text-chili"
                      : "border-espresso/12 bg-cream text-espresso hover:border-espresso/30"
                  }`}
                  key={preset}
                  onClick={() => setReason(preset)}
                  type="button"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              className="block text-xs font-extrabold text-ink-secondary"
              htmlFor="refund-reason-input"
            >
              Alasan pembatalan (minimal 5 karakter)
            </label>
            <textarea
              className="mt-1.5 w-full rounded-2xl border border-espresso/14 bg-cream-input p-3.5 text-sm font-medium text-espresso outline-none focus:border-espresso"
              id="refund-reason-input"
              maxLength={255}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Tuliskan alasan pembatalan pesanan stan ini..."
              required
              rows={3}
              value={reason}
            />
          </div>

          <div className="flex gap-2">
            <button
              className="min-h-11 flex-1 rounded-full border border-espresso/14 bg-white text-xs font-extrabold text-ink-secondary transition hover:bg-cream"
              onClick={onClose}
              type="button"
            >
              Batal
            </button>
            <button
              className="min-h-11 flex-1 rounded-full bg-danger text-xs font-extrabold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={isSubmitting || !isValid}
              type="submit"
            >
              {isSubmitting ? "Memproses..." : confirmLabel}
            </button>
          </div>
        </form>
    </ModalOverlay>
  );
}
