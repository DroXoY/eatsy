import { Icon } from "@/shared/components/Icon";

export function QuantityControl({
  quantity,
  max,
  compact = false,
  disabled = false,
  itemName = "menu",
  onAdd,
  onRemove,
}: {
  quantity: number;
  max: number;
  compact?: boolean;
  disabled?: boolean;
  itemName?: string;
  onAdd: () => void;
  onRemove: () => void;
}) {
  const isAddDisabled = disabled || max <= 0 || quantity >= max;

  if (quantity <= 0) {
    return (
      <button
        aria-label={`Tambah ${itemName} ke keranjang`}
        className={`grid place-items-center rounded-full bg-espresso text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-espresso-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-espresso disabled:cursor-not-allowed disabled:bg-[#cbb6ad] disabled:hover:translate-y-0 ${
          compact ? "h-10 w-10" : "h-11 w-11"
        }`}
        disabled={isAddDisabled}
        onClick={onAdd}
        type="button"
      >
        <Icon name="plus" size={compact ? 16 : 19} />
      </button>
    );
  }

  return (
    <div
      className={`flex items-center rounded-full bg-espresso text-white ${
        compact ? "gap-1 p-1" : "gap-2 p-1"
      }`}
    >
      <button
        aria-label={`Kurangi jumlah ${itemName}`}
        className={`grid place-items-center rounded-full hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-honey ${
          compact ? "h-8 w-8" : "h-9 w-9"
        }`}
        onClick={onRemove}
        type="button"
      >
        <Icon name="minus" size={15} />
      </button>
      <span className="min-w-4 text-center text-xs font-extrabold tabular-nums">{quantity}</span>
      <button
        aria-label={`Tambah jumlah ${itemName}`}
        className={`grid place-items-center rounded-full bg-honey text-espresso focus-visible:outline-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:bg-white/15 disabled:text-white/35 ${
          compact ? "h-8 w-8" : "h-9 w-9"
        }`}
        disabled={isAddDisabled}
        onClick={onAdd}
        type="button"
      >
        <Icon name="plus" size={15} />
      </button>
    </div>
  );
}
