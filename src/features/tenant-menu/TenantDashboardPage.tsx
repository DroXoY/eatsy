import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { playKdsChime } from "@/features/kds/kdsAudio";
import { KdsOrderCard } from "@/features/kds/KdsOrderCard";
import { useKdsPrefsStore } from "@/features/kds/kdsPrefsStore";
import { PickupVerificationModal } from "@/features/kds/PickupVerificationModal";
import {
  useCancelKdsOrder,
  useKdsOrders,
  useUpdateKdsOrderStatus,
  useVerifyKdsPickup,
} from "@/features/kds/useKdsOrders";
import { RefundReasonModal } from "@/features/refunds/RefundReasonModal";
import {
  useTenantMenus,
  useToggleTenantStatus,
} from "@/features/tenant-menu/useTenantMenus";
import { ApiError } from "@/services/apiClient";
import { Icon } from "@/shared/components/Icon";
import { EmptyState, ErrorState } from "@/shared/components/States";
import { useToastStore } from "@/shared/components/toastStore";
import type { TenantOrder } from "@/shared/types/api";
import { formatOperatingHours, formatRupiah } from "@/shared/utils/format";

type KdsFilter = "all_active" | "received" | "cooking" | "ready" | "completed";

export function TenantDashboardPage() {
  const [filter, setFilter] = useState<KdsFilter>("all_active");
  const [verifyingOrder, setVerifyingOrder] = useState<TenantOrder | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [cancellingOrder, setCancellingOrder] = useState<TenantOrder | null>(null);
  const soundEnabled = useKdsPrefsStore((state) => state.soundEnabled);
  const toggleSound = useKdsPrefsStore((state) => state.toggleSound);
  const pushToast = useToastStore((state) => state.push);

  const {
    data: kdsData,
    isLoading: loadingKds,
    isError: kdsError,
    error: kdsErrorObj,
    refetch: refetchKds,
    isRealtimeConnected,
    highlightedIds,
  } = useKdsOrders();

  const { data: menuData } = useTenantMenus();
  const toggleStatus = useToggleTenantStatus();
  const updateOrderStatus = useUpdateKdsOrderStatus();
  const verifyPickup = useVerifyKdsPickup();
  const cancelOrder = useCancelKdsOrder();

  const displayedOrders = useMemo(() => {
    if (!kdsData) return [];
    if (filter === "completed") return kdsData.completed_today;
    if (filter === "all_active") return kdsData.active_orders;
    return kdsData.active_orders.filter((order) => order.status === filter);
  }, [kdsData, filter]);

  if (loadingKds) {
    return (
      <main className="space-y-5">
        <div className="h-44 animate-pulse rounded-[28px] bg-sand/70" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div className="h-24 animate-pulse rounded-2xl bg-white" key={idx} />
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div className="h-64 animate-pulse rounded-[22px] bg-white" key={idx} />
          ))}
        </div>
      </main>
    );
  }

  if (kdsError || !kdsData) {
    return (
      <main>
        <ErrorState
          message={
            kdsErrorObj instanceof Error
              ? kdsErrorObj.message
              : "Gagal memuat antrean KDS tenant."
          }
          onRetry={() => void refetchKds()}
        />
      </main>
    );
  }

  const { tenant, counts } = kdsData;
  const lowStockCount = (menuData?.menus ?? []).filter(
    (menu) => menu.is_available && menu.stock <= 5,
  ).length;

  const filterTabs: Array<{ id: KdsFilter; label: string; count: number }> = [
    {
      id: "all_active",
      label: "Antrean aktif",
      count: counts.received + counts.cooking + counts.ready,
    },
    { id: "received", label: "Diterima", count: counts.received },
    { id: "cooking", label: "Dimasak", count: counts.cooking },
    { id: "ready", label: "Siap diambil", count: counts.ready },
    { id: "completed", label: "Selesai hari ini", count: kdsData.completed_today.length },
  ];

  return (
    <main className="space-y-6">
      <section className="rounded-[28px] bg-honey p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.11em] text-espresso">
                <span
                  className={`h-2 w-2 rounded-full ${
                    tenant.is_open ? "bg-status-ready-fg" : "bg-danger"
                  }`}
                />
                {tenant.is_open ? "Stan Buka" : "Stan Tutup"} ·{" "}
                {formatOperatingHours(tenant.open_time, tenant.close_time)}
              </span>

              <span className="inline-flex items-center gap-1.5 rounded-full bg-espresso px-3 py-1 text-[11px] font-bold text-white">
                <span
                  className={`h-2 w-2 rounded-full ${
                    isRealtimeConnected ? "bg-status-ready-fg" : "bg-honey"
                  }`}
                />
                {isRealtimeConnected ? "KDS Live WS" : "KDS Auto-sync (4 dtk)"}
              </span>
            </div>

            <h1 className="mt-3 text-2xl font-extrabold tracking-[-0.04em] text-espresso sm:text-3xl">
              Layar Dapur (KDS) · {tenant.name}
            </h1>
            <p className="mt-1 text-xs font-semibold text-ink-warm">
              Pesanan lunas masuk otomatis disertai notifikasi suara. Klik 1 tombol untuk lanjut
              tahap dapur.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              aria-label={soundEnabled ? "Bisukan notifikasi suara KDS" : "Aktifkan notifikasi suara KDS"}
              className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 py-2 text-xs font-extrabold transition ${
                soundEnabled
                  ? "bg-espresso text-white hover:bg-espresso-hover"
                  : "border border-espresso/20 bg-white/85 text-ink-secondary hover:bg-white"
              }`}
              onClick={() => {
                const next = !soundEnabled;
                toggleSound();
                if (next) {
                  playKdsChime();
                  pushToast("Suara notifikasi KDS diaktifkan.", "success");
                } else {
                  pushToast("Suara notifikasi KDS dibisukan.", "info");
                }
              }}
              type="button"
            >
              <Icon name={soundEnabled ? "volume-on" : "volume-off"} size={16} />
              {soundEnabled ? "Suara Aktif" : "Suara Mute"}
            </button>

            <button
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-espresso/20 bg-white/85 px-4 py-2 text-xs font-extrabold text-espresso transition hover:bg-white disabled:opacity-60"
              disabled={toggleStatus.isPending}
              onClick={() => toggleStatus.mutate(!tenant.is_open)}
              type="button"
            >
              {toggleStatus.isPending
                ? "Menyimpan..."
                : tenant.is_open
                  ? "Tutup stan"
                  : "Buka stan"}
            </button>

            <Link
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-espresso/20 bg-white/85 px-4 py-2 text-xs font-extrabold text-espresso transition hover:bg-white"
              to="/tenant/menus"
            >
              <Icon name="store" size={15} />
              Kelola menu
              {lowStockCount > 0 && (
                <span className="rounded-full bg-chili px-2 py-0.5 text-[10px] font-black text-white">
                  {lowStockCount} tipis
                </span>
              )}
            </Link>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-[20px] bg-espresso p-4 text-white">
          <p className="text-xs font-bold text-white/65">Saldo bersih (Escrow)</p>
          <p className="mt-1.5 text-xl font-black tabular-nums text-honey sm:text-2xl">
            {formatRupiah(tenant.current_balance ?? 0)}
          </p>
        </div>
        <div className="rounded-[20px] border border-status-received-fg/20 bg-white p-4">
          <p className="text-xs font-bold text-ink-muted">Pesanan baru (Diterima)</p>
          <p className="mt-1.5 text-2xl font-black tabular-nums text-status-received-fg">
            {counts.received}
          </p>
        </div>
        <div className="rounded-[20px] border border-status-cooking-fg/20 bg-white p-4">
          <p className="text-xs font-bold text-ink-muted">Sedang dimasak</p>
          <p className="mt-1.5 text-2xl font-black tabular-nums text-status-cooking-fg">
            {counts.cooking}
          </p>
        </div>
        <div className="rounded-[20px] border border-status-ready-fg/20 bg-white p-4">
          <p className="text-xs font-bold text-ink-muted">Siap diambil</p>
          <p className="mt-1.5 text-2xl font-black tabular-nums text-status-ready-fg">
            {counts.ready}
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex gap-2 overflow-x-auto pb-1" role="tablist">
            {filterTabs.map((tab) => (
              <button
                aria-selected={filter === tab.id}
                className={`inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-xs font-extrabold transition ${
                  filter === tab.id
                    ? "bg-espresso text-white"
                    : "border border-espresso/12 bg-white text-ink-secondary hover:border-espresso/30"
                }`}
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                role="tab"
                type="button"
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-black tabular-nums ${
                    filter === tab.id
                      ? "bg-honey text-espresso"
                      : "bg-cream-soft text-espresso"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          <button
            aria-label="Muat ulang antrean KDS"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-espresso/12 bg-white text-espresso transition hover:bg-cream-soft"
            onClick={() => void refetchKds()}
            type="button"
          >
            <Icon name="refresh" size={17} />
          </button>
        </div>

        {displayedOrders.length === 0 ? (
          <EmptyState
            description={
              filter === "completed"
                ? "Belum ada pesanan yang selesai diambil hari ini."
                : "Begitu mahasiswa menyelesaikan pembayaran QRIS, pesanan akan langsung muncul di sini dengan notifikasi suara."
            }
            eyebrow="Kitchen Display System"
            icon="bell"
            title={
              filter === "completed"
                ? "Belum ada pesanan selesai"
                : "Antrean dapur sedang kosong"
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {displayedOrders.map((order) => (
              <KdsOrderCard
                isHighlighted={highlightedIds.includes(order.id)}
                isUpdating={
                  (updateOrderStatus.isPending &&
                    updateOrderStatus.variables?.tenantOrderId === order.id) ||
                  (verifyPickup.isPending && verifyPickup.variables?.tenantOrderId === order.id) ||
                  (cancelOrder.isPending && cancelOrder.variables?.tenantOrderId === order.id)
                }
                key={order.id}
                onRequestCancel={(selectedOrder) => setCancellingOrder(selectedOrder)}
                onRequestVerifyPickup={(selectedOrder) => {
                  setVerifyError(null);
                  setVerifyingOrder(selectedOrder);
                }}
                onTransition={(tenantOrderId, nextStatus) =>
                  updateOrderStatus.mutate({ tenantOrderId, status: nextStatus })
                }
                order={order}
              />
            ))}
          </div>
        )}
      </section>

      <PickupVerificationModal
        errorMessage={verifyError}
        isSubmitting={verifyPickup.isPending}
        onClose={() => {
          setVerifyingOrder(null);
          setVerifyError(null);
        }}
        onConfirm={(pickupCode) => {
          if (!verifyingOrder) return;
          setVerifyError(null);
          verifyPickup.mutate(
            { tenantOrderId: verifyingOrder.id, pickupCode },
            {
              onSuccess: () => {
                setVerifyingOrder(null);
                setVerifyError(null);
              },
              onError: (err) => {
                setVerifyError(
                  err instanceof ApiError
                    ? err.message
                    : "Kode pengambilan tidak cocok. Periksa kembali.",
                );
              },
            },
          );
        }}
        order={verifyingOrder}
      />

      <RefundReasonModal
        amount={cancellingOrder?.subtotal_amount ?? 0}
        confirmLabel="Ya, Batalkan Pesanan"
        description={`Membatalkan pesanan ${cancellingOrder?.pickup_code ?? ""} hanya membatalkan bagian stan ini tanpa mengganggu stan lain. Stok menu akan otomatis dikembalikan dan refund parsial dicatat.`}
        eyebrow="Batalkan Pesanan Stan"
        isOpen={cancellingOrder !== null}
        isSubmitting={cancelOrder.isPending}
        onClose={() => setCancellingOrder(null)}
        onConfirm={(reason) => {
          if (!cancellingOrder) return;
          cancelOrder.mutate(
            { tenantOrderId: cancellingOrder.id, reason },
            { onSuccess: () => setCancellingOrder(null) },
          );
        }}
        presets={[
          "Bahan utama habis mendadak",
          "Menu baru saja terjual habis",
          "Kendala peralatan dapur",
        ]}
        title="Batalkan / Bahan Habis"
      />
    </main>
  );
}
