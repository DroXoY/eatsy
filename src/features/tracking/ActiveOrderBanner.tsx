import { Link } from "react-router-dom";
import { Icon } from "@/shared/components/Icon";
import type { OrderDetail } from "@/shared/types/api";
import {
  OVERALL_ORDER_STATUS_META,
  TENANT_ORDER_STATUS_META,
} from "@/shared/utils/order";

export function ActiveOrderBanner({ orders }: { orders: OrderDetail[] }) {
  if (orders.length === 0) return null;

  const primary = orders[0];
  const meta = OVERALL_ORDER_STATUS_META[primary.overall_status];
  const targetUrl =
    primary.payment_status === "pending"
      ? `/checkout/${primary.order_code}`
      : `/orders/${primary.order_code}`;

  return (
    <Link
      className="mb-4 block rounded-[22px] border border-espresso/10 bg-espresso p-4 text-white shadow-[0_12px_32px_rgba(75,33,24,0.22)] transition hover:-translate-y-0.5"
      to={targetUrl}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.13em] text-honey">
            Pesanan aktif {orders.length > 1 ? `(+${orders.length - 1} lainnya)` : ""}
          </p>
          <p className="mt-1 truncate text-base font-extrabold">{primary.order_code}</p>
        </div>
        <span
          className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold ${meta.badgeClass}`}
        >
          {meta.label}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {primary.tenant_orders.map((sub) => {
          const subMeta = TENANT_ORDER_STATUS_META[sub.status];
          return (
            <span
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white/90"
              key={sub.id}
            >
              <span>{sub.tenant?.name ?? `Stan #${sub.tenant_id}`}</span>
              <span className="text-honey">· {subMeta.label}</span>
            </span>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-white/12 pt-2.5 text-xs font-bold text-honey">
        <span>
          {primary.payment_status === "pending"
            ? "Lanjutkan pembayaran QRIS"
            : "Pantau progres dapur & kode ambil"}
        </span>
        <Icon name="chevron" size={16} />
      </div>
    </Link>
  );
}
