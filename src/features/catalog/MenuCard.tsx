import { Icon } from "@/shared/components/Icon";
import { MenuPhoto } from "@/shared/components/MenuPhoto";
import { QuantityControl } from "@/shared/components/QuantityControl";
import type { MenuItem } from "@/shared/types/api";
import { formatPrepTime, formatRupiah, formatStockLabel } from "@/shared/utils/format";

export function MenuCard({
  item,
  quantity,
  onAdd,
  onRemove,
}: {
  item: MenuItem;
  quantity: number;
  onAdd: () => void;
  onRemove: () => void;
}) {
  const isOutOfStock = item.stock <= 0;
  const isClosed = !item.tenant.is_open;
  const isLocked = isOutOfStock || isClosed;

  return (
    <article
      className={`group flex min-w-0 flex-col overflow-hidden rounded-[20px] border p-1.5 ${
        isOutOfStock
          ? "border-stone-200 bg-stone-100 text-stone-700"
          : "border-espresso/8 bg-white shadow-[0_8px_24px_rgba(75,33,24,0.05)]"
      }`}
    >
      <div className="relative h-28 overflow-hidden rounded-[16px] bg-sand md:h-36">
        <MenuPhoto
          alt={item.name}
          className={`h-full w-full object-cover ${
            isLocked
              ? "opacity-60 grayscale"
              : "transition duration-500 motion-safe:group-hover:scale-105"
          }`}
          src={item.image_url}
        />

        {item.tag && (
          <span className="absolute left-2 top-2 rounded-full bg-white/92 px-2 py-0.5 text-[10px] font-extrabold text-espresso backdrop-blur">
            {item.tag}
          </span>
        )}

        {isOutOfStock ? (
          <span className="absolute bottom-2 right-2 rounded-full bg-stone-700 px-2.5 py-1 text-[11px] font-extrabold text-white">
            Habis
          </span>
        ) : isClosed ? (
          <span className="absolute bottom-2 right-2 rounded-full bg-espresso/85 px-2.5 py-1 text-[11px] font-extrabold text-white">
            Stan tutup
          </span>
        ) : (
          <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded-full bg-espresso/88 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur">
            <Icon name="clock" size={11} />
            {formatPrepTime(item.prep_time_minutes)}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-2 pb-1.5">
        <div className="flex min-w-0 items-center gap-1 text-[11px] font-bold text-ink-muted">
          <Icon className="shrink-0" name="store" size={12} />
          <span className="truncate">{item.tenant.name}</span>
        </div>

        <h3 className="mt-1 line-clamp-2 min-h-[38px] text-[13px] font-extrabold leading-[19px] tracking-[-0.025em] text-espresso">
          {item.name}
        </h3>

        <p
          className={`mt-1 text-[11px] font-extrabold leading-4 ${
            isOutOfStock
              ? "text-stone-600"
              : item.stock <= 5
                ? "text-status-received-fg"
                : "text-ink-muted"
          }`}
        >
          {formatStockLabel(item.stock, item.unit)}
        </p>

        <div className="mt-auto flex items-center justify-between gap-1 pt-2.5">
          <p className="text-[14px] font-black tabular-nums text-espresso">
            {formatRupiah(item.price)}
          </p>
          <QuantityControl
            compact
            disabled={isLocked}
            itemName={item.name}
            max={item.stock}
            onAdd={onAdd}
            onRemove={onRemove}
            quantity={isLocked ? 0 : quantity}
          />
        </div>
      </div>
    </article>
  );
}
