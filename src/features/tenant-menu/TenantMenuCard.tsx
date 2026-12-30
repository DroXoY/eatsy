import { Icon } from "@/shared/components/Icon";
import { MenuPhoto } from "@/shared/components/MenuPhoto";
import type { MenuItem } from "@/shared/types/api";
import { formatPrepTime, formatRupiah } from "@/shared/utils/format";

export function TenantMenuCard({
  item,
  toggling,
  onEdit,
  onEditStock,
  onToggleAvailable,
  onDelete,
}: {
  item: MenuItem;
  toggling: boolean;
  onEdit: () => void;
  onEditStock: () => void;
  onToggleAvailable: () => void;
  onDelete: () => void;
}) {
  const isLowStock = item.stock <= 5;

  return (
    <article
      className={`flex min-w-0 flex-col overflow-hidden rounded-[22px] border p-2 transition ${
        item.is_available
          ? "border-espresso/8 bg-white shadow-[0_8px_24px_rgba(75,33,24,0.05)]"
          : "border-stone-200 bg-stone-100/90"
      }`}
    >
      <div className="relative h-32 overflow-hidden rounded-[16px] bg-sand">
        <MenuPhoto
          alt={item.name}
          className={`h-full w-full object-cover ${
            item.is_available ? "" : "opacity-55 grayscale"
          }`}
          src={item.image_url}
        />
        <span className="absolute left-2 top-2 rounded-full bg-white/92 px-2.5 py-0.5 text-[11px] font-extrabold text-espresso backdrop-blur">
          {item.category.name}
        </span>
        <span
          className={`absolute bottom-2 right-2 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold text-white backdrop-blur ${
            item.stock === 0
              ? "bg-stone-700"
              : isLowStock
                ? "bg-status-received-fg"
                : "bg-status-ready-fg"
          }`}
        >
          Stok {item.stock}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-2.5">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
              item.is_available
                ? "bg-status-ready-bg text-status-ready-fg"
                : "bg-stone-200 text-stone-700"
            }`}
          >
            {item.is_available ? "Aktif di katalog" : "Nonaktif"}
          </span>
          <span className="text-[11px] font-semibold text-ink-muted">
            {formatPrepTime(item.prep_time_minutes)}
          </span>
        </div>

        <h3 className="mt-2 line-clamp-2 min-h-[40px] text-sm font-extrabold leading-5 text-espresso">
          {item.name}
        </h3>

        <p className="mt-1 text-base font-black tabular-nums text-espresso">
          {formatRupiah(item.price)}
        </p>

        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-cream-soft p-2">
          <div className="min-w-0 pl-1">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-ink-muted">
              {item.stock === 0 ? "Status stok" : "Stok tersedia"}
            </p>
            <p
              className={`truncate text-xs font-black ${
                item.stock === 0
                  ? "text-danger"
                  : isLowStock
                    ? "text-status-received-fg"
                    : "text-espresso"
              }`}
            >
              {item.stock === 0 ? "Stok habis" : `${item.stock} ${item.unit}`}
            </p>
          </div>
          <button
            aria-label={`Atur stok ${item.name}`}
            className="min-h-9 rounded-full bg-espresso px-3.5 text-xs font-extrabold text-white transition hover:bg-espresso-hover"
            onClick={onEditStock}
            type="button"
          >
            Atur stok
          </button>
        </div>

        <div className="mt-2.5 grid grid-cols-3 gap-1.5 pt-1">
          <button
            aria-label={`Edit menu ${item.name}`}
            className="inline-flex min-h-10 items-center justify-center gap-1 rounded-xl border border-espresso/12 bg-white text-xs font-extrabold text-espresso transition hover:bg-cream"
            onClick={onEdit}
            type="button"
          >
            <Icon name="edit" size={14} />
            Edit
          </button>
          <button
            aria-label={
              item.is_available ? `Nonaktifkan ${item.name}` : `Aktifkan ${item.name}`
            }
            className="inline-flex min-h-10 items-center justify-center gap-1 rounded-xl border border-espresso/12 bg-white text-xs font-extrabold text-ink-secondary transition hover:bg-cream disabled:opacity-50"
            disabled={toggling}
            onClick={onToggleAvailable}
            type="button"
          >
            <Icon name={item.is_available ? "eye-off" : "eye"} size={14} />
            {item.is_available ? "Sembunyi" : "Aktifkan"}
          </button>
          <button
            aria-label={`Hapus menu ${item.name}`}
            className="inline-flex min-h-10 items-center justify-center gap-1 rounded-xl bg-status-received-bg text-xs font-extrabold text-danger transition hover:bg-danger hover:text-white"
            onClick={onDelete}
            type="button"
          >
            <Icon name="trash" size={14} />
            Hapus
          </button>
        </div>
      </div>
    </article>
  );
}
