import { RefundStatusBadge } from "@/features/refunds/RefundStatusBadge";
import { Icon } from "@/shared/components/Icon";
import type { TenantOrder, TenantOrderStatus } from "@/shared/types/api";
import { formatRupiah } from "@/shared/utils/format";
import {
  formatShortTime,
  getNextKdsAction,
  TENANT_ORDER_STATUS_META,
} from "@/shared/utils/order";

interface KdsOrderCardProps {
  order: TenantOrder;
  isHighlighted: boolean;
  isUpdating: boolean;
  onTransition: (
    tenantOrderId: number,
    nextStatus: Extract<TenantOrderStatus, "cooking" | "ready">,
  ) => void;
  onRequestVerifyPickup: (order: TenantOrder) => void;
  onRequestCancel: (order: TenantOrder) => void;
}

export function KdsOrderCard({
  order,
  isHighlighted,
  isUpdating,
  onTransition,
  onRequestVerifyPickup,
  onRequestCancel,
}: KdsOrderCardProps) {
  const statusMeta = TENANT_ORDER_STATUS_META[order.status];
  const nextAction = getNextKdsAction(order.status);
  const canTenantCancel =
    order.status === "received" || order.status === "cooking" || order.status === "ready";
  const isScheduledPreOrder =
    order.pickup_mode === "scheduled" && Boolean(order.scheduled_pickup_at);

  return (
    <article
      className={`flex flex-col justify-between rounded-[22px] border bg-white p-5 shadow-[0_8px_24px_rgba(75,33,24,0.06)] transition ${
        isHighlighted
          ? "border-chili ring-4 ring-chili/20"
          : order.status === "received"
            ? "border-status-received-fg/35"
            : order.status === "ready"
              ? "border-status-ready-fg/35"
              : "border-espresso/10"
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.13em] text-ink-muted">
              Kode ambil
            </p>
            <p className="mt-0.5 text-3xl font-black tracking-[0.06em] text-espresso">
              {order.pickup_code}
            </p>
          </div>

          <span
            className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold ${statusMeta.badgeClass}`}
          >
            {statusMeta.label}
          </span>
        </div>

        {/* PBI-12: Sorotan jelas jadwal Pre-Order kelas pada kartu KDS */}
        {isScheduledPreOrder && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-chili/25 bg-status-received-bg px-3 py-2 text-xs font-extrabold text-chili">
            <span className="inline-flex items-center gap-1.5">
              <Icon name="clock" size={14} />
              Pre-Order · {formatShortTime(order.scheduled_pickup_at)}
            </span>
            <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-black text-espresso">
              Terjadwal
            </span>
          </div>
        )}

        {/* PBI-18: Info pengajuan refund / pembatalan */}
        {order.refund && (
          <div className="mt-3 rounded-xl border border-danger/20 bg-status-received-bg/70 px-3 py-2 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <RefundStatusBadge status={order.refund.status} />
              <span className="font-black tabular-nums text-danger">
                {formatRupiah(order.refund.amount)}
              </span>
            </div>
            <p className="mt-1 font-semibold text-espresso">Alasan: {order.refund.reason}</p>
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
          <span className="inline-flex items-center gap-1 rounded-full bg-cream-soft px-2.5 py-1 text-espresso">
            <Icon name="user" size={12} />
            {order.customer?.name ?? "Mahasiswa"}
          </span>

          {!isScheduledPreOrder && order.order_type === "pre_order" ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-status-received-bg px-2.5 py-1 text-chili">
              <Icon name="clock" size={12} />
              Pre-Order
            </span>
          ) : order.table_number ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-honey-soft px-2.5 py-1 text-espresso">
              <Icon name="pin" size={12} />
              Meja #{order.table_number}
            </span>
          ) : null}

          <span className="ml-auto text-ink-muted">
            Masuk {formatShortTime(order.received_at ?? order.created_at)}
          </span>
        </div>

        <div className="mt-4 rounded-2xl bg-cream p-3.5">
          <ul className="space-y-2">
            {order.items.map((item) => (
              <li className="flex items-start justify-between gap-2 text-sm" key={item.id}>
                <span className="font-extrabold text-espresso">
                  <span className="mr-1.5 inline-grid h-5 min-w-5 place-items-center rounded-md bg-honey-soft px-1 text-xs font-black text-espresso">
                    {item.quantity}×
                  </span>
                  {item.menu_name}
                  {item.notes && (
                    <span className="mt-0.5 block text-xs font-medium text-ink-muted">
                      Catatan: {item.notes}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-xs font-bold tabular-nums text-ink-secondary">
                  {formatRupiah(item.line_total)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-4 space-y-3 border-t border-espresso/8 pt-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-ink-muted">Hak bersih stan (netto)</span>
          <span className="font-black tabular-nums text-espresso">
            {formatRupiah(order.net_tenant_amount)}
          </span>
        </div>

        {nextAction ? (
          <div className="space-y-2">
            <button
              className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-extrabold transition disabled:opacity-60 ${nextAction.buttonClass}`}
              disabled={isUpdating}
              onClick={() => {
                if (order.status === "ready") {
                  onRequestVerifyPickup(order);
                  return;
                }
                onTransition(
                  order.id,
                  nextAction.nextStatus as Extract<TenantOrderStatus, "cooking" | "ready">,
                );
              }}
              type="button"
            >
              <Icon
                name={
                  order.status === "received"
                    ? "chef"
                    : order.status === "ready"
                      ? "shield"
                      : "check"
                }
                size={17}
              />
              {isUpdating ? "Memperbarui..." : nextAction.buttonLabel}
            </button>

            {canTenantCancel && (
              <button
                className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full border border-danger/25 bg-status-received-bg/60 px-4 text-xs font-extrabold text-danger transition hover:bg-status-received-bg disabled:opacity-55"
                disabled={isUpdating}
                onClick={() => onRequestCancel(order)}
                type="button"
              >
                <Icon name="warning" size={14} />
                Batalkan / Bahan Habis
              </button>
            )}
          </div>
        ) : (
          <div className="rounded-full bg-status-done-bg py-2.5 text-center text-xs font-extrabold text-ink-secondary">
            {order.status === "picked_up"
              ? `Selesai diambil pukul ${formatShortTime(order.picked_up_at)}`
              : order.cancel_reason
                ? `Dibatalkan: ${order.cancel_reason}`
                : "Pesanan dibatalkan"}
          </div>
        )}
      </div>
    </article>
  );
}
