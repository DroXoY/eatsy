import { Icon, type IconName } from "@/shared/components/Icon";

export function MenuCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="animate-pulse overflow-hidden rounded-[20px] border border-espresso/8 bg-white p-1.5"
    >
      <div className="h-28 rounded-[16px] bg-sand/70" />
      <div className="space-y-2 p-2">
        <div className="h-3 w-20 rounded bg-sand/60" />
        <div className="h-4 w-full rounded bg-sand/80" />
        <div className="h-3 w-24 rounded bg-sand/50" />
        <div className="flex items-center justify-between pt-1">
          <div className="h-4 w-16 rounded bg-sand/80" />
          <div className="h-9 w-9 rounded-full bg-sand/80" />
        </div>
      </div>
    </div>
  );
}

export function ErrorState({
  title = "Gagal memuat data",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <section
      aria-live="polite"
      className="rounded-[24px] border border-danger/15 bg-white px-6 py-10 text-center shadow-[0_8px_24px_rgba(75,33,24,0.05)]"
    >
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-status-received-bg text-danger">
        <Icon name="warning" size={26} />
      </span>
      <h2 className="mt-4 text-lg font-extrabold text-espresso">{title}</h2>
      <p className="mx-auto mt-1.5 max-w-sm text-xs font-medium leading-5 text-ink-muted">
        {message}
      </p>
      {onRetry && (
        <button
          className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-espresso px-5 py-2.5 text-xs font-extrabold text-white transition hover:bg-espresso-hover"
          onClick={onRetry}
          type="button"
        >
          <Icon name="refresh" size={15} />
          Coba lagi
        </button>
      )}
    </section>
  );
}

export function EmptyState({
  icon = "store",
  eyebrow,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon?: IconName;
  eyebrow?: string;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <section className="flex flex-col items-center justify-center rounded-[28px] border border-espresso/8 bg-white px-6 py-12 text-center shadow-[0_8px_24px_rgba(75,33,24,0.05)]">
      <span className="grid h-16 w-16 place-items-center rounded-full bg-cream-soft text-ink-secondary">
        <Icon name={icon} size={30} />
      </span>
      {eyebrow && (
        <p className="mt-5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-chili">
          {eyebrow}
        </p>
      )}
      <h2 className="mt-2 text-xl font-extrabold tracking-[-0.04em] text-espresso">{title}</h2>
      <p className="mt-2 max-w-sm text-xs font-medium leading-5 text-ink-muted">{description}</p>
      {actionLabel && onAction && (
        <button
          className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-espresso px-6 py-3 text-sm font-extrabold text-white transition hover:-translate-y-0.5 hover:bg-espresso-hover"
          onClick={onAction}
          type="button"
        >
          {actionLabel}
          <Icon name="chevron" size={16} />
        </button>
      )}
    </section>
  );
}
