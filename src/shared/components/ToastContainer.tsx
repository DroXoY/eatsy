import { Icon } from "@/shared/components/Icon";
import { type ToastTone, useToastStore } from "@/shared/components/toastStore";

const TONE_STYLES: Record<ToastTone, string> = {
  success: "border-status-ready-fg/25 bg-status-ready-bg text-status-ready-fg",
  error: "border-danger/25 bg-status-received-bg text-danger",
  info: "border-espresso/15 bg-white text-espresso",
};

export function ToastContainer() {
  const toasts = useToastStore((state) => state.toasts);
  const dismiss = useToastStore((state) => state.dismiss);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-4 z-[90] mx-auto flex w-full max-w-[420px] flex-col gap-2 px-4"
    >
      {toasts.map((toast) => (
        <div
          className={`pointer-events-auto flex items-center gap-3 rounded-2xl border px-4 py-3 text-xs font-extrabold shadow-[0_14px_32px_rgba(75,33,24,0.16)] backdrop-blur-md ${TONE_STYLES[toast.tone]}`}
          key={toast.id}
          role="status"
        >
          <Icon
            name={toast.tone === "success" ? "check" : toast.tone === "error" ? "warning" : "bell"}
            size={17}
          />
          <p className="min-w-0 flex-1 leading-5">{toast.message}</p>
          <button
            aria-label="Tutup notifikasi"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full hover:bg-black/5"
            onClick={() => dismiss(toast.id)}
            type="button"
          >
            <Icon name="close" size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
