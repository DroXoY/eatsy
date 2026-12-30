import { Icon } from "@/shared/components/Icon";

export function BackButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-ink-secondary transition hover:text-espresso focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-espresso"
      onClick={onClick}
      type="button"
    >
      <Icon name="arrow" size={19} />
      {label}
    </button>
  );
}
