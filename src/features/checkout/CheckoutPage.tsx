import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useCartStore } from "@/features/cart/cartStore";
import { catalogKeys } from "@/features/catalog/catalogKeys";
import { useCatalog } from "@/features/catalog/useCatalog";
import { PickupScheduleSheet } from "@/features/checkout/PickupScheduleSheet";
import { QrisPaymentPanel } from "@/features/checkout/QrisPaymentPanel";
import { orderKeys } from "@/features/tracking/orderKeys";
import { useOrderDetail, useOrderRealtime } from "@/features/tracking/useOrders";
import { ApiError } from "@/services/apiClient";
import { catalogApi } from "@/services/catalogApi";
import { useRealtimeConnected } from "@/services/echoClient";
import { orderApi } from "@/services/orderApi";
import { BackButton } from "@/shared/components/BackButton";
import { Icon } from "@/shared/components/Icon";
import { EmptyState, ErrorState } from "@/shared/components/States";
import { useToastStore } from "@/shared/components/toastStore";
import type { OrderDetail, PaymentStatus } from "@/shared/types/api";
import { calculateLocalCartSummary } from "@/shared/utils/cart";
import { formatOperatingHours, formatRupiah } from "@/shared/utils/format";
import {
  formatDynamicEtaLabel,
  formatShortDateTime,
  formatShortTime,
} from "@/shared/utils/order";

function generateIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `chk-${crypto.randomUUID()}`;
  }
  return `chk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function CheckoutPage() {
  const navigate = useNavigate();
  const { orderCode } = useParams<{ orderCode?: string }>();
  const queryClient = useQueryClient();
  const pushToast = useToastStore((state) => state.push);
  const isRealtimeConnected = useRealtimeConnected();

  const cartItems = useCartStore((state) => state.items);
  const orderType = useCartStore((state) => state.orderType);
  const tableNumber = useCartStore((state) => state.tableNumber);
  const pickupMode = useCartStore((state) => state.pickupMode);
  const scheduledPickupAt = useCartStore((state) => state.scheduledPickupAt);
  const setPickupSchedule = useCartStore((state) => state.setPickupSchedule);
  const clearCart = useCartStore((state) => state.clearCart);

  const { data: catalog } = useCatalog();
  const localSummary = useMemo(
    () => calculateLocalCartSummary(cartItems, catalog?.menus ?? []),
    [cartItems, catalog?.menus],
  );

  const estimateItems = useMemo(
    () =>
      Object.entries(cartItems)
        .filter(([, qty]) => qty > 0)
        .map(([menuId, quantity]) => ({ menu_id: Number(menuId), quantity })),
    [cartItems],
  );

  const { data: serverEstimate } = useQuery({
    queryKey: [
      ...catalogKeys.estimate(estimateItems),
      orderType,
      tableNumber,
      pickupMode,
      scheduledPickupAt,
    ],
    queryFn: () =>
      catalogApi.estimateCart(estimateItems, {
        order_type: orderType,
        table_number: orderType === "self_order" ? tableNumber : null,
        pickup_mode: pickupMode,
        scheduled_pickup_at: pickupMode === "scheduled" ? scheduledPickupAt : null,
      }),
    enabled: !orderCode && estimateItems.length > 0,
    staleTime: 10_000,
  });

  const idempotencyKeyRef = useRef<string>(generateIdempotencyKey());
  const [createdOrder, setCreatedOrder] = useState<OrderDetail | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [scheduleSheetOpen, setScheduleSheetOpen] = useState(false);

  const activeOrderCode = orderCode ?? createdOrder?.order_code;
  const {
    data: fetchedOrder,
    isLoading: loadingOrder,
    isError: orderLoadError,
    error: orderErrorObj,
    refetch: refetchOrder,
  } = useOrderDetail(activeOrderCode);

  const currentOrder = fetchedOrder ?? createdOrder;

  const checkoutMutation = useMutation({
    mutationFn: () =>
      orderApi.checkout(
        {
          order_type: orderType,
          table_number: orderType === "self_order" ? tableNumber : null,
          pickup_mode: pickupMode,
          scheduled_pickup_at: pickupMode === "scheduled" ? scheduledPickupAt : null,
          items: estimateItems,
        },
        idempotencyKeyRef.current,
      ),
    onSuccess: (order) => {
      setCheckoutError(null);
      setCreatedOrder(order);
      queryClient.setQueryData(orderKeys.detail(order.order_code), order);
      void queryClient.invalidateQueries({ queryKey: orderKeys.list() });
      void queryClient.invalidateQueries({ queryKey: catalogKeys.all });
      clearCart();
      pushToast("Tagihan QRIS siap! Selesaikan pembayaran sebelum batas waktu habis.", "success");
      navigate(`/checkout/${order.order_code}`, { replace: true });
    },
    onError: (err) => {
      // Regenerate idempotency key jika gagal validasi agar user bisa langsung coba lagi setelah memperbaiki jadwal/stok
      idempotencyKeyRef.current = generateIdempotencyKey();
      const message =
        err instanceof ApiError
          ? err.message
          : "Checkout gagal diproses. Periksa kembali jadwal atau stok menu di keranjang.";
      setCheckoutError(message);
      pushToast(message, "error");
      void queryClient.invalidateQueries({ queryKey: catalogKeys.all });
    },
  });

  const simulateMutation = useMutation({
    mutationFn: ({
      paymentId,
      outcome,
    }: {
      paymentId: number;
      outcome: Extract<PaymentStatus, "paid" | "failed" | "expired">;
    }) => orderApi.simulatePayment(paymentId, outcome),
    onSuccess: (result) => {
      const nextOrder = result.order;
      setCreatedOrder(nextOrder);
      queryClient.setQueryData(orderKeys.detail(nextOrder.order_code), nextOrder);
      void queryClient.invalidateQueries({ queryKey: orderKeys.list() });
      void queryClient.invalidateQueries({ queryKey: catalogKeys.all });

      if (nextOrder.payment_status === "paid") {
        pushToast("Pembayaran QRIS lunas! Pesanan sudah masuk ke dapur stan.", "success");
        navigate(`/orders/${nextOrder.order_code}`, { replace: true });
      } else {
        pushToast("Pembayaran dibatalkan/kedaluwarsa. Stok menu telah dikembalikan.", "info");
      }
    },
    onError: (err) => {
      pushToast(
        err instanceof ApiError ? err.message : "Simulasi pembayaran gagal dijalankan.",
        "error",
      );
    },
  });

  const handlePaymentConfirmed = useCallback(() => {
    if (!activeOrderCode) return;
    void queryClient.invalidateQueries({ queryKey: catalogKeys.all });
  }, [activeOrderCode, queryClient]);

  useOrderRealtime(currentOrder?.id, currentOrder?.order_code, {
    onPaymentConfirmed: handlePaymentConfirmed,
  });

  useEffect(() => {
    if (currentOrder?.payment_status === "paid") {
      const timer = window.setTimeout(() => {
        navigate(`/orders/${currentOrder.order_code}`, { replace: true });
      }, 700);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [currentOrder?.payment_status, currentOrder?.order_code, navigate]);

  const scheduleMeta = serverEstimate?.schedule;
  const effectiveOpenTime = scheduleMeta?.open_time ?? "08:00:00";
  const effectiveCloseTime = scheduleMeta?.close_time ?? "16:00:00";
  const minLeadMinutes = scheduleMeta?.min_lead_minutes ?? Math.max(15, localSummary.maxPrepMinutes);
  const needsScheduleSelection = pickupMode === "scheduled" && !scheduledPickupAt;
  const scheduleHasServerError =
    pickupMode === "scheduled" && Boolean(scheduledPickupAt) && scheduleMeta?.is_valid === false;
  const overallEtaMinutes =
    serverEstimate?.max_estimated_prep_minutes ?? localSummary.maxPrepMinutes;
  const totalActiveQueue = serverEstimate?.total_active_queue_count ?? 0;
  const serverGroupByTenantId = useMemo(
    () => new Map((serverEstimate?.groups ?? []).map((g) => [g.tenant.id, g])),
    [serverEstimate?.groups],
  );

  // Mode 1: Menampilkan tagihan QRIS untuk order yang sudah dibuat
  if (activeOrderCode) {
    if (loadingOrder && !currentOrder) {
      return (
        <main className="space-y-4 px-4 pb-28 pt-5 md:px-0 md:pb-14 md:pt-6">
          <div className="h-10 w-36 animate-pulse rounded-full bg-sand/70" />
          <div className="h-96 animate-pulse rounded-[28px] bg-white" />
        </main>
      );
    }

    if (orderLoadError && !currentOrder) {
      return (
        <main className="px-4 pb-28 pt-5 md:px-0 md:pb-14 md:pt-6">
          <BackButton label="Kembali ke beranda" onClick={() => navigate("/canteen")} />
          <div className="mt-5">
            <ErrorState
              message={
                orderErrorObj instanceof Error
                  ? orderErrorObj.message
                  : "Gagal memuat detail tagihan QRIS."
              }
              onRetry={() => void refetchOrder()}
            />
          </div>
        </main>
      );
    }

    if (!currentOrder) return null;

    const isCancelledOrExpired =
      currentOrder.payment_status === "expired" || currentOrder.payment_status === "failed";

    return (
      <main className="space-y-5 px-4 pb-28 pt-5 md:px-0 md:pb-14 md:pt-6">
        <BackButton label="Kembali ke beranda" onClick={() => navigate("/canteen")} />

        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-chili">
            Single Checkout QRIS
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-[-0.05em] text-espresso">
            Selesaikan pembayaran
          </h1>
          <div className="mt-2 flex flex-wrap gap-2">
            {currentOrder.pickup_mode === "scheduled" && currentOrder.scheduled_pickup_at ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-status-received-bg px-3 py-1 text-[11px] font-extrabold text-chili">
                <Icon name="clock" size={12} />
                Pre-Order · {formatShortDateTime(currentOrder.scheduled_pickup_at)}
              </span>
            ) : currentOrder.table_number ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-honey-soft px-3 py-1 text-[11px] font-extrabold text-espresso">
                <Icon name="pin" size={12} />
                Self-Order · Meja #{currentOrder.table_number}
              </span>
            ) : null}
          </div>
        </div>

        <div className="space-y-5 lg:grid lg:grid-cols-[1fr_380px] lg:items-start lg:gap-6 lg:space-y-0">
          <QrisPaymentPanel
            isRealtimeConnected={isRealtimeConnected}
            isSimulating={simulateMutation.isPending}
            onRefresh={() => void refetchOrder()}
            onSimulate={(outcome) => {
              if (!currentOrder.payment) return;
              simulateMutation.mutate({ paymentId: currentOrder.payment.id, outcome });
            }}
            order={currentOrder}
          />

          <div className="space-y-4 lg:sticky lg:top-24">
            <section className="rounded-[24px] border border-espresso/8 bg-white p-5">
              <h2 className="text-sm font-extrabold text-espresso">
                Rincian pesanan ({currentOrder.tenant_orders.length} stan)
              </h2>
              <div className="mt-4 space-y-4">
                {currentOrder.tenant_orders.map((sub) => (
                  <div className="rounded-2xl bg-cream p-3.5" key={sub.id}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-extrabold text-espresso">
                        {sub.tenant?.name ?? `Stan #${sub.tenant_id}`}
                      </p>
                      <span className="text-xs font-black tabular-nums text-espresso">
                        {formatRupiah(sub.subtotal_amount)}
                      </span>
                    </div>
                    <ul className="mt-2 space-y-1 text-xs font-medium text-ink-secondary">
                      {sub.items.map((item) => (
                        <li className="flex justify-between gap-2" key={item.id}>
                          <span>
                            {item.quantity}× {item.menu_name}
                          </span>
                          <span className="tabular-nums">{formatRupiah(item.line_total)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <div className="mt-4 space-y-1.5 border-t border-espresso/10 pt-3 text-xs">
                <div className="flex justify-between text-ink-secondary">
                  <span>Subtotal semua stan</span>
                  <span className="font-bold tabular-nums">
                    {formatRupiah(currentOrder.subtotal_amount)}
                  </span>
                </div>
                <div className="flex justify-between text-ink-secondary">
                  <span>Biaya layanan</span>
                  <span className="font-bold tabular-nums">
                    {formatRupiah(currentOrder.service_fee_amount)}
                  </span>
                </div>
                <div className="flex justify-between pt-1 text-sm font-black text-espresso">
                  <span>Total QRIS</span>
                  <span className="tabular-nums">{formatRupiah(currentOrder.total_amount)}</span>
                </div>
              </div>
            </section>

            {isCancelledOrExpired && (
              <button
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-espresso py-3.5 text-sm font-extrabold text-white transition hover:bg-espresso-hover"
                onClick={() => navigate("/canteen")}
                type="button"
              >
                Pesan ulang dari katalog
                <Icon name="chevron" size={16} />
              </button>
            )}
          </div>
        </div>
      </main>
    );
  }

  // Mode 2: Konfirmasi sebelum membuat tagihan QRIS dari keranjang
  if (localSummary.groups.length === 0) {
    return (
      <main className="px-4 pb-28 pt-5 md:px-0 md:pb-14 md:pt-6">
        <BackButton label="Kembali ke katalog" onClick={() => navigate("/canteen")} />
        <div className="mt-6">
          <EmptyState
            actionLabel="Pilih menu dulu"
            description="Keranjangmu masih kosong. Tambahkan menu dari satu atau beberapa stan untuk membuat tagihan QRIS."
            eyebrow="Belum ada pesanan"
            icon="qr"
            onAction={() => navigate("/canteen")}
            title="Siap checkout tanpa antre?"
          />
        </div>
      </main>
    );
  }

  return (
    <main className="space-y-5 px-4 pb-28 pt-5 md:px-0 md:pb-14 md:pt-6">
      <BackButton label="Kembali ke keranjang" onClick={() => navigate("/cart")} />

      <div>
        <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-chili">
          Konfirmasi pesanan
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-[-0.05em] text-espresso">
          Buat kode QRIS
        </h1>
        <p className="mt-1.5 text-xs font-medium text-ink-muted">
          1× bayar QRIS untuk {localSummary.tenantCount} stan sekaligus. Stok langsung dikunci begitu
          kode QRIS dibuat.
        </p>
      </div>

      {checkoutError && (
        <div
          className="rounded-2xl border border-danger/20 bg-status-received-bg p-4 text-xs font-bold text-danger"
          role="alert"
        >
          <p className="flex items-center gap-1.5 font-extrabold">
            <Icon name="warning" size={16} />
            {checkoutError}
          </p>
        </div>
      )}

      <div className="space-y-5 lg:grid lg:grid-cols-[1fr_360px] lg:items-start lg:gap-6 lg:space-y-0">
        <div className="space-y-5">
          {/* PBI-12: Pemilihan Mode & Jadwal Pengambilan */}
      <section className="space-y-3 rounded-[24px] border border-espresso/8 bg-white p-5">
        <div className="flex items-center justify-between text-xs font-bold text-ink-secondary">
          <span>Sumber pesanan</span>
          <span className="rounded-full bg-honey-soft px-3 py-1 text-[11px] font-extrabold text-espresso">
            {orderType === "pre_order"
              ? "Pre-Order Kelas"
              : tableNumber
                ? `Self-Order · Meja #${tableNumber}`
                : "Self-Order Kantin"}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            className={`min-h-12 rounded-2xl border p-3 text-left transition ${
              pickupMode === "asap"
                ? "border-espresso bg-espresso text-white"
                : "border-espresso/12 bg-cream-input text-espresso hover:border-espresso/30"
            }`}
            onClick={() => {
              setPickupSchedule("asap", null);
              setCheckoutError(null);
            }}
            type="button"
          >
            <span className="block text-xs font-extrabold">Sesegera mungkin</span>
            <span
              className={`mt-0.5 block text-[11px] font-semibold ${
                pickupMode === "asap" ? "text-honey" : "text-ink-muted"
              }`}
            >
              ~{overallEtaMinutes} mnt ·{" "}
              {totalActiveQueue > 0 ? `${totalActiveQueue} antrean KDS` : "Dapur lengang"}
            </span>
          </button>

          <button
            className={`min-h-12 rounded-2xl border p-3 text-left transition ${
              pickupMode === "scheduled"
                ? "border-chili bg-status-received-bg text-espresso ring-2 ring-chili/25"
                : "border-espresso/12 bg-cream-input text-espresso hover:border-espresso/30"
            }`}
            onClick={() => {
              setPickupSchedule("scheduled", scheduledPickupAt);
              setScheduleSheetOpen(true);
            }}
            type="button"
          >
            <span className="block text-xs font-extrabold text-chili">Jadwalkan (Pre-Order)</span>
            <span className="mt-0.5 block text-[11px] font-bold text-espresso">
              {scheduledPickupAt ? `Pukul ${formatShortTime(scheduledPickupAt)}` : "Pilih jam ambil"}
            </span>
          </button>
        </div>

        {pickupMode === "scheduled" && (
          <div className="rounded-2xl bg-cream p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink-muted">
                  Jadwal pengambilan dipilih
                </p>
                <p className="mt-0.5 text-sm font-black text-espresso">
                  {scheduledPickupAt
                    ? formatShortDateTime(scheduledPickupAt)
                    : "Belum memilih jam pengambilan"}
                </p>
                <p className="mt-0.5 text-[11px] font-semibold text-ink-muted">
                  Jam buka stan: {formatOperatingHours(effectiveOpenTime, effectiveCloseTime)} WIB
                </p>
              </div>
              <button
                className="min-h-10 shrink-0 rounded-full bg-espresso px-3.5 text-xs font-extrabold text-white transition hover:bg-espresso-hover"
                onClick={() => setScheduleSheetOpen(true)}
                type="button"
              >
                {scheduledPickupAt ? "Ubah jam" : "Pilih jam"}
              </button>
            </div>

            {scheduleMeta && !scheduleMeta.is_valid && scheduleMeta.error_message && (
              <p className="mt-2 text-xs font-bold text-danger" role="alert">
                {scheduleMeta.error_message}
              </p>
            )}
          </div>
        )}
      </section>

      <section className="space-y-3 rounded-[24px] border border-espresso/8 bg-white p-5">
        <h2 className="text-xs font-extrabold uppercase tracking-[0.12em] text-ink-muted">
          Rincian menu ({localSummary.tenantCount} stan)
        </h2>

        <div className="space-y-3">
          {localSummary.groups.map((group) => {
            const serverGroup = serverGroupByTenantId.get(group.tenantId);
            const tenantEtaMinutes =
              serverGroup?.estimated_prep_minutes ?? group.estimatedPrepMinutes;
            const tenantQueueCount = serverGroup?.active_queue_count;
            return (
              <div className="rounded-2xl bg-cream p-3.5" key={group.tenantId}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold text-espresso">{group.tenantName}</p>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-bold text-chili">
                      <Icon name="clock" size={11} />
                      {formatDynamicEtaLabel(tenantEtaMinutes, tenantQueueCount)}
                    </p>
                  </div>
                  <p className="text-xs font-black tabular-nums text-espresso">
                    {formatRupiah(group.subtotal)}
                  </p>
                </div>
                <ul className="mt-2 space-y-1 text-xs text-ink-secondary">
                  {group.items.map((item) => (
                    <li className="flex justify-between gap-2" key={item.menu.id}>
                      <span>
                        {item.quantity}× {item.menu.name}
                      </span>
                      <span className="tabular-nums">{formatRupiah(item.lineTotal)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>
        </div>

      <aside className="rounded-[28px] bg-espresso p-6 text-white shadow-[0_18px_50px_rgba(75,33,24,0.2)] lg:sticky lg:top-24">
        <div className="mb-4 flex items-center justify-between gap-2 rounded-2xl bg-white/10 px-3.5 py-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-bold text-white/80">
            <Icon name="clock" size={14} />
            Estimasi siap gabungan
          </span>
          <span className="font-black text-honey">
            {pickupMode === "scheduled" && scheduledPickupAt
              ? `Pukul ${formatShortTime(scheduledPickupAt)} WIB`
              : `~${overallEtaMinutes} mnt${
                  serverEstimate?.estimated_ready_at
                    ? ` (${formatShortTime(serverEstimate.estimated_ready_at)} WIB)`
                    : ""
                }`}
          </span>
        </div>

        <div className="space-y-2 text-sm">
          <div className="flex justify-between text-white/75">
            <span>Subtotal ({localSummary.itemCount} item)</span>
            <span className="font-bold tabular-nums">{formatRupiah(localSummary.subtotal)}</span>
          </div>
          <div className="flex justify-between text-white/75">
            <span>Biaya layanan</span>
            <span className="font-bold tabular-nums">{formatRupiah(localSummary.serviceFee)}</span>
          </div>
          <div className="my-3 h-px bg-white/12" />
          <div className="flex justify-between text-lg font-black">
            <span>Total QRIS</span>
            <span className="tabular-nums text-honey">{formatRupiah(localSummary.total)}</span>
          </div>
        </div>

        <button
          className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-honey py-3.5 text-sm font-extrabold text-espresso transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-55"
          disabled={checkoutMutation.isPending || scheduleHasServerError}
          onClick={() => {
            if (needsScheduleSelection) {
              setScheduleSheetOpen(true);
              return;
            }
            checkoutMutation.mutate();
          }}
          type="button"
        >
          <Icon name={needsScheduleSelection ? "clock" : "qr"} size={18} />
          {checkoutMutation.isPending
            ? "Membuat tagihan QRIS..."
            : needsScheduleSelection
              ? "Pilih jam pengambilan dulu"
              : scheduleHasServerError
                ? "Perbaiki jadwal pengambilan dulu"
                : "Buat QRIS & Bayar Sekarang"}
        </button>
      </aside>
      </div>

      <PickupScheduleSheet
        closeTime={effectiveCloseTime}
        isOpen={scheduleSheetOpen}
        minLeadMinutes={minLeadMinutes}
        onClose={() => setScheduleSheetOpen(false)}
        onSelect={(iso) => {
          setPickupSchedule("scheduled", iso);
          setCheckoutError(null);
        }}
        openTime={effectiveOpenTime}
        selectedIso={scheduledPickupAt}
      />
    </main>
  );
}
