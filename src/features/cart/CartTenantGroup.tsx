import { Icon } from "@/shared/components/Icon";
import { MenuPhoto } from "@/shared/components/MenuPhoto";
import { QuantityControl } from "@/shared/components/QuantityControl";
import type { CartEstimateTenantGroup } from "@/shared/types/api";
import type { LocalTenantCartGroup } from "@/shared/utils/cart";
import { formatRupiah } from "@/shared/utils/format";
import { formatDynamicEtaLabel } from "@/shared/utils/order";

export function CartTenantGroup({
  group,
  serverGroup,
  onUpdateQty,
}: {
  group: LocalTenantCartGroup;
  serverGroup?: CartEstimateTenantGroup;
  onUpdateQty: (menuId: number, delta: number, availableStock: number) => void;
}) {
  const displayEtaMinutes = serverGroup?.estimated_prep_minutes ?? group.estimatedPrepMinutes;
  const activeQueueCount = serverGroup?.active_queue_count;
  const etaLabel = formatDynamicEtaLabel(displayEtaMinutes, activeQueueCount);
  return (
    <section className="overflow-hidden rounded-[24px] border border-espresso/10 bg-white shadow-[0_8px_24px_rgba(75,33,24,0.05)]">
      <header className="flex items-center justify-between gap-3 border-b border-espresso/8 bg-cream-input px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-xs font-black text-espresso"
            style={{ backgroundColor: group.tenantBadgeColor }}
          >
            {group.tenantInitials}
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-extrabold text-espresso">{group.tenantName}</h2>
            <p
              className={`mt-0.5 flex items-center gap-1.5 text-[11px] font-bold ${
                activeQueueCount && activeQueueCount > 0 ? "text-chili" : "text-ink-muted"
              }`}
            >
              <Icon name="clock" size={12} />
              {etaLabel}
            </p>
          </div>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
            group.tenantIsOpen
              ? "bg-status-ready-bg text-status-ready-fg"
              : "bg-status-received-bg text-danger"
          }`}
        >
          {group.tenantIsOpen ? "Buka" : "Tutup"}
        </span>
      </header>

      <div className="divide-y divide-espresso/8 px-3">
        {group.items.map(({ menu, quantity, lineTotal }) => (
          <div className="flex items-center gap-3 py-3" key={menu.id}>
            <MenuPhoto
              alt={menu.name}
              className="h-[68px] w-[68px] shrink-0 rounded-[14px] object-cover"
              src={menu.image_url}
            />
            <div className="min-w-0 flex-1">
              <h3 className="line-clamp-2 text-[13px] font-extrabold leading-[18px] text-espresso">
                {menu.name}
              </h3>
              <p className="mt-1 text-xs font-black tabular-nums text-espresso">
                {formatRupiah(menu.price)}{" "}
                <span className="font-semibold text-ink-muted">
                  × {quantity} = {formatRupiah(lineTotal)}
                </span>
              </p>
              <p
                className={`mt-0.5 text-[11px] font-bold ${
                  menu.stock <= 5 ? "text-status-received-fg" : "text-ink-muted"
                }`}
              >
                Stok tersisa {menu.stock} {menu.unit}
              </p>
            </div>
            <QuantityControl
              compact
              itemName={menu.name}
              max={menu.stock}
              onAdd={() => onUpdateQty(menu.id, 1, menu.stock)}
              onRemove={() => onUpdateQty(menu.id, -1, menu.stock)}
              quantity={quantity}
            />
          </div>
        ))}
      </div>

      <footer className="flex items-center justify-between border-t border-espresso/8 bg-cream/70 px-4 py-3">
        <span className="text-xs font-bold text-ink-secondary">
          Subtotal {group.tenantName} ({group.itemCount} item)
        </span>
        <span className="text-sm font-black tabular-nums text-espresso">
          {formatRupiah(group.subtotal)}
        </span>
      </footer>
    </section>
  );
}
