import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { RefundReasonModal } from "@/features/refunds/RefundReasonModal";
import { RefundStatusBadge } from "@/features/refunds/RefundStatusBadge";
import {
  useInAppNotifications,
  useMarkNotificationRead,
  useOrderNotifications,
} from "@/features/tracking/useOrderNotifications";
import {
  useOrderDetail,
  useOrderRealtime,
  useRequestSubOrderRefund,
} from "@/features/tracking/useOrders";
import { useRealtimeConnected } from "@/services/echoClient";
import { BackButton } from "@/shared/components/BackButton";
import { Icon } from "@/shared/components/Icon";
import { ErrorState } from "@/shared/components/States";
import { useToastStore } from "@/shared/components/toastStore";
import type {
  RefundStatusUpdatedEvent,
  TenantOrder,
  TenantOrderCancelledEvent,
  TenantOrderStatus,
  TenantOrderStatusUpdatedEvent,
} from "@/shared/types/api";
import { formatRupiah } from "@/shared/utils/format";
import {
  formatShortTime,
  getOrderProgressStep,
  OVERALL_ORDER_STATUS_META,
  TENANT_ORDER_STATUS_META,
} from "@/shared/utils/order";

const STEPS = [
  { step: 1, label: "Diterima" },
  { step: 2, label: "Dimasak" },
  { step: 3, label: "Siap" },
  { step: 4, label: "Diambil" },
] as const;

export function OrderTrackingPage() {
  const navigate = useNavigate();
  const { orderCode } = useParams<{ orderCode: string }>();
  const pushToast = useToastStore((state) => state.push);
  const isRealtimeConnected = useRealtimeConnected();

  const { data: order, isLoading, isError, error, refetch } = useOrderDetail(orderCode);
  const { permission, requestPermission, notifyOrderReady } = useOrderNotifications();
  const { data: notificationsData } = useInAppNotifications();
  const markRead = useMarkNotificationRead();
  const requestRefund = useRequestSubOrderRefund(orderCode);
  const [refundTarget, setRefundTarget] = useState<TenantOrder | null>(null);

  const prevStatusMapRef = useRef<Map<number, TenantOrderStatus> | null>(null);

  const handleStatusUpdated = useCallback(
    (event: TenantOrderStatusUpdatedEvent) => {
      if (event.status === "ready") {
        notifyOrderReady({
          tenantOrderId: event.tenant_order_id,
          tenantName: event.tenant_name,
          pickupCode: event.pickup_code,
          orderCode: event.order_code,
        });
        return;
      }

      const label =
        event.status_label ?? TENANT_ORDER_STATUS_META[event.status]?.label ?? event.status;
      pushToast(`${event.tenant_name}: status pesanan berubah menjadi ${label}.`, "info");
    },
    [notifyOrderReady, pushToast],
  );

  const handleOrderCancelled = useCallback(
    (event: TenantOrderCancelledEvent) => {
      pushToast(
        `${event.tenant_name} (${event.pickup_code}) dibatalkan: ${event.cancel_reason}`,
        "info",
      );
    },
    [pushToast],
  );

  const handleRefundUpdated = useCallback(
    (event: RefundStatusUpdatedEvent) => {
      pushToast(
        `Status refund ${event.tenant_name}: ${event.status_label}.`,
        event.status === "processed" ? "success" : "info",
      );
    },
    [pushToast],
  );

  useOrderRealtime(order?.id, order?.order_code, {
    onStatusUpdated: handleStatusUpdated,
    onOrderCancelled: handleOrderCancelled,
    onRefundUpdated: handleRefundUpdated,
  });

  // Fallback deteksi perubahan status ke "ready" saat polling (jika WebSocket sempat terputus)
  useEffect(() => {
    if (!order) return;

    if (prevStatusMapRef.current === null) {
      prevStatusMapRef.current = new Map(
        order.tenant_orders.map((sub) => [sub.id, sub.status]),
      );
      return;
    }

    for (const sub of order.tenant_orders) {
      const previous = prevStatusMapRef.current.get(sub.id);
      if (previous && previous !== "ready" && sub.status === "ready") {
        notifyOrderReady({
          tenantOrderId: sub.id,
          tenantName: sub.tenant?.name ?? `Stan #${sub.tenant_id}`,
          pickupCode: sub.pickup_code,
          orderCode: order.order_code,
        });
      }
      prevStatusMapRef.current.set(sub.id, sub.status);
    }
  }, [order, notifyOrderReady]);

  const unreadOrderNotifications = useMemo(() => {
    if (!order || !notificationsData) return [];
    return notificationsData.notifications.filter(
      (item) => !item.is_read && item.data.order_code === order.order_code,
    );
  }, [order, notificationsData]);

  const handleCopyPickupCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      pushToast(`Kode pengambilan ${code} disalin.`, "success");
    } catch {
      pushToast(`Kode pengambilan: ${code}`, "info");
    }
  };

  if (isLoading) {
    return (
      <main className="space-y-4 px-4 pb-28 pt-5 md:px-0 md:pb-14 md:pt-6">
        <div className="h-10 w-36 animate-pulse rounded-full bg-sand/70" />
        <div className="h-44 animate-pulse rounded-[28px] bg-white" />
        <div className="h-56 animate-pulse rounded-[24px] bg-white" />
      </main>
    );
  }

  if (isError || !order) {
    return (
      <main className="px-4 pb-28 pt-5 md:px-0 md:pb-14 md:pt-6">
        <BackButton label="Kembali ke pesanan" onClick={() => navigate("/history")} />
        <div className="mt-5">
          <ErrorState
            message={
              error instanceof Error ? error.message : "Gagal memuat status pesanan."
            }
            onRetry={() => void refetch()}
          />
        </div>
      </main>
    );
  }

  const currentStep = getOrderProgressStep(order);
  const overallMeta = OVERALL_ORDER_STATUS_META[order.overall_status];

  return (
    <main className="space-y-5 px-4 pb-28 pt-5 md:px-0 md:pb-14 md:pt-6" aria-live="polite">
      <div className="flex items-center justify-between gap-2">
        <BackButton label="Daftar pesanan" onClick={() => navigate("/history")} />
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-bold text-ink-secondary shadow-xs">
          <span
            className={`h-2 w-2 rounded-full ${
              isRealtimeConnected ? "bg-status-ready-fg" : "bg-honey"
            }`}
          />
          {isRealtimeConnected ? "Live KDS" : "Auto-sync"}
        </span>
      </div>

      <div className="space-y-5 lg:grid lg:grid-cols-[380px_1fr] lg:items-start lg:gap-6 lg:space-y-0">
        <div className="space-y-5 lg:sticky lg:top-24">
          {/* PBI-11: Tampilkan ajakan aktivasi hanya saat notifikasi browser belum dinyalakan */}
          {permission === "default" &&
            order.overall_status !== "completed" &&
            order.overall_status !== "cancelled" && (
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-espresso/10 bg-white px-4 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-honey-soft text-espresso">
                    <Icon name="bell" size={17} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-espresso">
                      Aktifkan notifikasi siap ambil
                    </p>
                    <p className="truncate text-[11px] font-medium text-ink-muted">
                      Biar tidak perlu cek layar terus saat menunggu.
                    </p>
                  </div>
                </div>

                <button
                  className="min-h-10 shrink-0 rounded-full bg-espresso px-3.5 text-[11px] font-extrabold text-white transition hover:bg-espresso-hover"
                  onClick={() => void requestPermission()}
                  type="button"
                >
                  Aktifkan
                </button>
              </div>
            )}

          {/* PBI-11: Notifikasi persisten yang masuk saat browser sempat tertutup */}
      {unreadOrderNotifications.length > 0 && (
        <section className="space-y-2" aria-label="Notifikasi pesanan siap diambil">
          {unreadOrderNotifications.map((notif) => (
            <div
              className="flex items-start justify-between gap-3 rounded-2xl border border-status-ready-fg/30 bg-status-ready-bg p-4 text-status-ready-fg"
              key={notif.id}
              role="status"
            >
              <div className="min-w-0">
                <p className="text-xs font-extrabold">{notif.title}</p>
                <p className="mt-0.5 text-[11px] font-semibold leading-5 text-espresso/80">
                  {notif.body}
                </p>
              </div>
              <button
                className="min-h-9 shrink-0 rounded-full bg-white px-3 text-[11px] font-extrabold text-status-ready-fg shadow-xs transition hover:bg-cream"
                disabled={markRead.isPending}
                onClick={() => markRead.mutate(notif.id)}
                type="button"
              >
                Tandai dibaca
              </button>
            </div>
          ))}
        </section>
      )}

      <section className="rounded-[28px] bg-espresso p-6 text-white shadow-[0_18px_50px_rgba(75,33,24,0.2)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-honey">
              Pelacakan pesanan
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-[-0.04em]">
              {order.order_code}
            </h1>
            <p className="mt-1 text-xs font-semibold text-white/70">
              Total dibayar {formatRupiah(order.total_amount)} ·{" "}
              {order.tenant_orders.length} stan
            </p>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {order.pickup_mode === "scheduled" && order.scheduled_pickup_at ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-chili px-2.5 py-1 text-[11px] font-extrabold text-white">
                  <Icon name="clock" size={12} />
                  Pre-Order · {formatShortTime(order.scheduled_pickup_at)}
                </span>
              ) : order.table_number ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-extrabold text-honey">
                  <Icon name="pin" size={12} />
                  Self-Order · Meja #{order.table_number}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2.5 py-1 text-[11px] font-bold text-white/85">
                  <Icon name="clock" size={12} />
                  {order.order_type === "pre_order" ? "Pre-Order Kelas" : "Self-Order · Sesegera mungkin"}
                </span>
              )}
            </div>
          </div>
          <span
            className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold ${overallMeta.badgeClass}`}
          >
            {overallMeta.label}
          </span>
        </div>

        {order.payment_status === "pending" ? (
          <button
            className="mt-5 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-honey py-3 text-xs font-extrabold text-espresso transition hover:bg-white"
            onClick={() => navigate(`/checkout/${order.order_code}`)}
            type="button"
          >
            <Icon name="qr" size={16} />
            Buka QRIS untuk membayar
          </button>
        ) : (
          <div className="mt-6 grid grid-cols-4 gap-2">
            {STEPS.map((item) => {
              const completed = currentStep > item.step;
              const active = currentStep === item.step;
              return (
                <div className="text-center" key={item.step}>
                  <div className="mx-auto flex items-center justify-center">
                    <span
                      className={`grid h-8 w-8 place-items-center rounded-full text-xs font-black transition ${
                        completed
                          ? "bg-honey text-espresso"
                          : active
                            ? "bg-chili text-white ring-4 ring-chili/30"
                            : "bg-white/12 text-white/45"
                      }`}
                    >
                      {completed ? <Icon name="check" size={15} /> : item.step}
                    </span>
                  </div>
                  <p
                    className={`mt-2 text-[11px] font-bold ${
                      completed || active ? "text-white" : "text-white/45"
                    }`}
                  >
                    {item.label}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>
        </div>

      <section className="space-y-4">
        <h2 className="text-sm font-extrabold uppercase tracking-[0.12em] text-chili">
          Status per stan & bukti kode ambil
        </h2>

        {order.tenant_orders.map((sub) => {
          const statusMeta = TENANT_ORDER_STATUS_META[sub.status];
          const isReady = sub.status === "ready";
          return (
            <article
              className={`rounded-[24px] border bg-white p-5 shadow-[0_8px_24px_rgba(75,33,24,0.05)] transition ${
                isReady ? "border-status-ready-fg ring-2 ring-status-ready-fg/20" : "border-espresso/8"
              }`}
              key={sub.id}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-sm font-black text-espresso"
                    style={{ backgroundColor: sub.tenant?.badge_color ?? "#ffede6" }}
                  >
                    {sub.tenant?.initials ?? "ST"}
                  </span>
                  <div>
                    <h3 className="text-base font-extrabold text-espresso">
                      {sub.tenant?.name ?? `Stan #${sub.tenant_id}`}
                    </h3>
                    <p className="text-xs font-semibold text-ink-muted">
                      {order.pickup_mode === "scheduled" && order.scheduled_pickup_at
                        ? `Target ambil ${formatShortTime(order.scheduled_pickup_at)}`
                        : `Est. siap ${formatShortTime(sub.estimated_ready_at)} (${sub.estimated_prep_minutes} mnt)`}
                    </p>
                  </div>
                </div>

                <span
                  className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold ${statusMeta.badgeClass}`}
                >
                  {statusMeta.label}
                </span>
              </div>

              {sub.status !== "pending_payment" && sub.status !== "cancelled" && (
                <div
                  className={`mt-4 rounded-2xl border p-4 text-center ${
                    isReady
                      ? "border-status-ready-fg/30 bg-status-ready-bg"
                      : "border-espresso/8 bg-cream"
                  }`}
                >
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-muted">
                    Bukti kode pengambilan stan ini
                  </p>
                  <div className="mt-1.5 flex items-center justify-center gap-2">
                    <p className="text-4xl font-black tracking-[0.08em] text-espresso">
                      {sub.pickup_code}
                    </p>
                    <button
                      aria-label={`Salin kode pengambilan ${sub.pickup_code}`}
                      className="grid h-9 w-9 place-items-center rounded-full bg-white text-espresso shadow-xs transition hover:bg-honey-soft"
                      onClick={() => void handleCopyPickupCode(sub.pickup_code)}
                      type="button"
                    >
                      <Icon name="copy" size={16} />
                    </button>
                  </div>
                  <p
                    className={`mt-1.5 text-[11px] font-bold ${
                      isReady ? "text-status-ready-fg" : "text-ink-secondary"
                    }`}
                  >
                    {isReady
                      ? "Pesanan sudah siap! Sebutkan/tunjukkan kode ini di konter stan untuk verifikasi."
                      : sub.status === "picked_up"
                        ? `Terverifikasi & diambil pada ${formatShortTime(sub.picked_up_at)}. Selamat menikmati!`
                        : "Tunjukkan kode ini ke stan saat status berubah menjadi Siap diambil."}
                  </p>
                </div>
              )}

              <ul className="mt-4 space-y-2 border-t border-espresso/8 pt-3 text-xs">
                {sub.items.map((item) => (
                  <li className="flex justify-between gap-2 text-ink-secondary" key={item.id}>
                    <span className="font-semibold text-espresso">
                      {item.quantity}× {item.menu_name}
                    </span>
                    <span className="font-bold tabular-nums">{formatRupiah(item.line_total)}</span>
                  </li>
                ))}
              </ul>

              {/* PBI-18: Status refund parsial & tombol ajukan pembatalan saat status Diterima */}
              {sub.refund ? (
                <div className="mt-4 rounded-2xl border border-espresso/10 bg-cream p-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <RefundStatusBadge status={sub.refund.status} />
                    <span className="font-black tabular-nums text-danger">
                      {formatRupiah(sub.refund.amount)}
                    </span>
                  </div>
                  <p className="mt-1.5 font-semibold text-espresso">
                    Alasan: {sub.refund.reason}
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-ink-muted">
                    {sub.refund.status === "requested"
                      ? "Menunggu tinjauan admin kantin. Pesanan di stan lain tetap berjalan normal."
                      : sub.refund.status === "approved"
                        ? "Pembatalan disetujui & stok dikembalikan. Pengembalian dana sedang diproses."
                        : sub.refund.status === "processed"
                          ? "Dana telah selesai dikembalikan ke sumber pembayaranmu."
                          : "Pengajuan pembatalan ditolak. Pesanan stan ini tetap diproses."}
                  </p>
                </div>
              ) : sub.status === "received" &&
                (order.payment_status === "paid" ||
                  order.payment_status === "partially_refunded") ? (
                <div className="mt-4 border-t border-espresso/8 pt-3">
                  <button
                    className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full border border-danger/25 bg-status-received-bg/60 px-4 text-xs font-extrabold text-danger transition hover:bg-status-received-bg"
                    onClick={() => setRefundTarget(sub)}
                    type="button"
                  >
                    <Icon name="refund" size={14} />
                    Ajukan Pembatalan Stan Ini
                  </button>
                </div>
              ) : null}
            </article>
          );
        })}
      </section>
      </div>

      <RefundReasonModal
        amount={refundTarget?.subtotal_amount ?? 0}
        confirmLabel="Kirim Pengajuan"
        description={`Pengajuan hanya berlaku untuk stan ${refundTarget?.tenant?.name ?? ""} (${refundTarget?.pickup_code ?? ""}) selama pesanan belum dimasak. Pesanan di stan lain tetap diproses.`}
        eyebrow="Pembatalan Parsial"
        isOpen={refundTarget !== null}
        isSubmitting={requestRefund.isPending}
        onClose={() => setRefundTarget(null)}
        onConfirm={(reason) => {
          if (!refundTarget) return;
          requestRefund.mutate(
            { tenantOrderId: refundTarget.id, reason },
            { onSuccess: () => setRefundTarget(null) },
          );
        }}
        presets={[
          "Salah pilih menu / porsi",
          "Waktu istirahat hampir habis",
          "Ingin ganti ke stan lain",
        ]}
        title="Ajukan Pembatalan"
      />
    </main>
  );
}
