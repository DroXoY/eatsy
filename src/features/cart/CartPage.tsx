import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "@/features/auth/authStore";
import { useCartStore } from "@/features/cart/cartStore";
import { CartTenantGroup } from "@/features/cart/CartTenantGroup";
import { catalogKeys } from "@/features/catalog/catalogKeys";
import { useCatalog } from "@/features/catalog/useCatalog";
import { catalogApi } from "@/services/catalogApi";
import { BackButton } from "@/shared/components/BackButton";
import { Icon } from "@/shared/components/Icon";
import { EmptyState } from "@/shared/components/States";
import { useToastStore } from "@/shared/components/toastStore";
import { calculateLocalCartSummary } from "@/shared/utils/cart";
import { formatRupiah } from "@/shared/utils/format";
import { formatShortTime } from "@/shared/utils/order";

export function CartPage() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const cartMap = useCartStore((state) => state.items);
  const updateItem = useCartStore((state) => state.updateItem);
  const clearCart = useCartStore((state) => state.clearCart);
  const pushToast = useToastStore((state) => state.push);

  const { data: catalog } = useCatalog();
  const localSummary = useMemo(
    () => calculateLocalCartSummary(cartMap, catalog?.menus ?? []),
    [cartMap, catalog?.menus],
  );

  const estimatePayload = useMemo(
    () =>
      Object.entries(cartMap)
        .filter(([, quantity]) => quantity > 0)
        .map(([menuId, quantity]) => ({ menu_id: Number(menuId), quantity })),
    [cartMap],
  );

  const { data: serverEstimate, isFetching: verifyingServer } = useQuery({
    queryKey: catalogKeys.estimate(estimatePayload),
    queryFn: () => catalogApi.estimateCart(estimatePayload),
    enabled: estimatePayload.length > 0,
    staleTime: 10_000,
  });

  const displaySubtotal = serverEstimate?.subtotal_amount ?? localSummary.subtotal;
  const displayServiceFee = serverEstimate?.service_fee_amount ?? localSummary.serviceFee;
  const displayTotal = serverEstimate?.total_amount ?? localSummary.total;
  const displayItemCount = serverEstimate?.item_count ?? localSummary.itemCount;
  const displayTenantCount = serverEstimate?.tenant_count ?? localSummary.tenantCount;
  const displayMaxEtaMinutes =
    serverEstimate?.max_estimated_prep_minutes ?? localSummary.maxPrepMinutes;
  const displayTotalActiveQueue = serverEstimate?.total_active_queue_count ?? 0;
  const warnings = serverEstimate?.warnings ?? [];

  const serverGroupByTenantId = useMemo(
    () => new Map((serverEstimate?.groups ?? []).map((g) => [g.tenant.id, g])),
    [serverEstimate?.groups],
  );

  const handleProceed = () => {
    if (!user) {
      pushToast("Silakan masuk sebagai mahasiswa terlebih dahulu untuk lanjut checkout.", "info");
      navigate("/login", { state: { from: "/checkout" } });
      return;
    }
    if (user.role !== "student") {
      pushToast("Checkout hanya tersedia untuk akun mahasiswa.", "error");
      return;
    }
    if (warnings.length > 0) {
      pushToast("Periksa peringatan stok atau status stan sebelum melanjutkan.", "error");
      return;
    }
    navigate("/checkout");
  };

  return (
    <main className="px-4 pb-28 pt-5 md:px-0 md:pb-14 md:pt-6">
      <BackButton label="Kembali pilih menu" onClick={() => navigate("/canteen")} />

      {localSummary.groups.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            actionLabel="Mulai pilih menu"
            description="Jelajahi menu dari berbagai stan kantin dan kumpulkan semuanya dalam satu keranjang."
            eyebrow="Keranjang kosong"
            icon="bag"
            onAction={() => navigate("/canteen")}
            title="Belum ada menu yang dipilih"
          />
        </div>
      ) : (
        <div className="mt-5 space-y-6">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-chili">
                Satu keranjang, semua stan
              </p>
              <h1 className="mt-1 text-3xl font-extrabold tracking-[-0.05em] text-espresso">
                Keranjangmu
              </h1>
            </div>
            <button
              className="min-h-10 rounded-full border border-espresso/14 bg-white px-3.5 text-xs font-extrabold text-ink-secondary transition hover:border-danger/30 hover:text-danger"
              onClick={() => {
                clearCart();
                pushToast("Keranjang dikosongkan.", "info");
              }}
              type="button"
            >
              Kosongkan
            </button>
          </div>

          <div className="space-y-6 lg:grid lg:grid-cols-[1fr_360px] lg:items-start lg:gap-6 lg:space-y-0">
            <div className="space-y-4">
              {warnings.length > 0 && (
                <div
                  aria-live="polite"
                  className="space-y-1.5 rounded-2xl border border-danger/20 bg-status-received-bg p-4 text-xs font-bold text-danger"
                  role="alert"
                >
                  <p className="flex items-center gap-1.5 font-extrabold">
                    <Icon name="warning" size={16} />
                    Perlu perhatian sebelum checkout:
                  </p>
                  <ul className="list-disc space-y-1 pl-5 font-semibold">
                    {warnings.map((warning) => (
                      <li key={`${warning.menu_id}-${warning.code}`}>{warning.message}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="space-y-4">
                {localSummary.groups.map((group) => (
                  <CartTenantGroup
                    group={group}
                    key={group.tenantId}
                    onUpdateQty={(menuId, delta, maxStock) => updateItem(menuId, delta, maxStock)}
                    serverGroup={serverGroupByTenantId.get(group.tenantId)}
                  />
                ))}
              </div>

              <div className="flex items-start gap-3 rounded-2xl bg-honey-soft p-4 text-xs font-semibold leading-5 text-ink-warm">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-honey text-espresso">
                  <Icon name="clock" size={18} />
                </span>
                <div>
                  <p className="font-extrabold text-espresso">
                    Estimasi siap gabungan: ~{displayMaxEtaMinutes} menit
                    {serverEstimate?.estimated_ready_at
                      ? ` (sekitar ${formatShortTime(serverEstimate.estimated_ready_at)} WIB)`
                      : ""}
                  </p>
                  <p className="mt-0.5 text-[11px] font-semibold text-ink-warm">
                    Pesanan dari <strong>{displayTenantCount} stan</strong> dihitung dinamis
                    berdasarkan waktu masak &{" "}
                    {displayTotalActiveQueue > 0
                      ? `${displayTotalActiveQueue} antrean dapur KDS aktif`
                      : "kondisi dapur lengang"}
                    .
                  </p>
                </div>
              </div>
            </div>

            <aside className="rounded-[28px] bg-espresso p-6 text-white shadow-[0_18px_50px_rgba(75,33,24,0.2)] lg:sticky lg:top-24">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-extrabold">Ringkasan pesanan</h2>
              {verifyingServer && (
                <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-honey">
                  Sinkronisasi...
                </span>
              )}
            </div>

            <div className="mt-5 space-y-2.5 text-sm">
              {serverEstimate && serverEstimate.groups.length > 0
                ? serverEstimate.groups.map((group) => (
                    <div
                      className="flex justify-between text-xs text-white/70"
                      key={group.tenant.id}
                    >
                      <span className="truncate pr-3">
                        {group.tenant.name} ({group.item_count} item)
                      </span>
                      <span className="shrink-0 font-bold tabular-nums">
                        {formatRupiah(group.subtotal_amount)}
                      </span>
                    </div>
                  ))
                : localSummary.groups.map((group) => (
                    <div
                      className="flex justify-between text-xs text-white/70"
                      key={group.tenantId}
                    >
                      <span className="truncate pr-3">
                        {group.tenantName} ({group.itemCount} item)
                      </span>
                      <span className="shrink-0 font-bold tabular-nums">
                        {formatRupiah(group.subtotal)}
                      </span>
                    </div>
                  ))}
              <div className="my-3 h-px bg-white/12" />
              <div className="flex justify-between text-white/75">
                <span>Subtotal ({displayItemCount} item)</span>
                <span className="font-bold tabular-nums">{formatRupiah(displaySubtotal)}</span>
              </div>
              <div className="flex justify-between text-white/75">
                <span>Biaya layanan</span>
                <span className="font-bold tabular-nums">{formatRupiah(displayServiceFee)}</span>
              </div>
              <div className="my-3 h-px bg-white/12" />
              <div className="flex justify-between text-lg font-black">
                <span>Total keseluruhan</span>
                <span className="tabular-nums text-honey">{formatRupiah(displayTotal)}</span>
              </div>
            </div>

            <button
              className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-honey py-3.5 text-sm font-extrabold text-espresso transition hover:bg-white"
              onClick={handleProceed}
              type="button"
            >
              {user ? "Lanjut ke pembayaran QRIS" : "Masuk untuk checkout"}
              <Icon name="chevron" size={17} />
            </button>
            <p className="mt-3 text-center text-[11px] font-semibold text-white/55">
              1× bayar QRIS dinamis · saldo otomatis dipecah ke tiap stan.
            </p>
          </aside>
          </div>
        </div>
      )}
    </main>
  );
}
