import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { useCartStore } from "@/features/cart/cartStore";
import { MenuCard } from "@/features/catalog/MenuCard";
import { TenantFilterStrip } from "@/features/catalog/TenantFilterStrip";
import { useCatalog } from "@/features/catalog/useCatalog";
import { useCatalogRealtime } from "@/features/catalog/useCatalogRealtime";
import { ActiveOrderBanner } from "@/features/tracking/ActiveOrderBanner";
import { useInAppNotifications } from "@/features/tracking/useOrderNotifications";
import { useStudentOrders } from "@/features/tracking/useOrders";
import { Icon } from "@/shared/components/Icon";
import { EmptyState, ErrorState, MenuCardSkeleton } from "@/shared/components/States";
import { useToastStore } from "@/shared/components/toastStore";
import { isActiveOrder } from "@/shared/utils/order";

export function CatalogPage() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const isPreOrderRoute = location.pathname === "/preorder";
  const tableFromUrl = searchParams.get("table");

  const cartItems = useCartStore((state) => state.items);
  const tableNumber = useCartStore((state) => state.tableNumber);
  const updateItem = useCartStore((state) => state.updateItem);
  const syncWithMenus = useCartStore((state) => state.syncWithMenus);
  const setOrderContext = useCartStore((state) => state.setOrderContext);
  const pushToast = useToastStore((state) => state.push);

  const [search, setSearch] = useState("");
  const [selectedTenantSlug, setSelectedTenantSlug] = useState<string | null>(null);
  const [selectedCategorySlug, setSelectedCategorySlug] = useState<string | null>(null);

  const { data: catalog, isLoading, isError, error, refetch } = useCatalog();
  const { isRealtimeConnected } = useCatalogRealtime();
  const { data: studentOrders } = useStudentOrders();
  const { data: notificationsData } = useInAppNotifications();

  const unreadReadyNotif = useMemo(
    () => notificationsData?.notifications.find((n) => !n.is_read && n.kind === "order_ready") ?? null,
    [notificationsData],
  );

  const activeOrders = useMemo(
    () => (studentOrders ?? []).filter(isActiveOrder),
    [studentOrders],
  );

  useEffect(() => {
    if (isPreOrderRoute) {
      setOrderContext("pre_order", null);
    } else if (tableFromUrl) {
      setOrderContext("self_order", tableFromUrl);
    } else {
      setOrderContext("self_order");
    }
  }, [isPreOrderRoute, tableFromUrl, setOrderContext]);

  useEffect(() => {
    if (!catalog?.menus) return;
    const adjusted = syncWithMenus(catalog.menus);
    if (adjusted) {
      pushToast("Sebagian isi keranjang disesuaikan dengan stok katalog terbaru.", "info");
    }
  }, [catalog?.menus, syncWithMenus, pushToast]);

  const selectedTenant = useMemo(
    () => catalog?.tenants.find((tenant) => tenant.slug === selectedTenantSlug) ?? null,
    [catalog?.tenants, selectedTenantSlug],
  );

  const filteredMenus = useMemo(() => {
    if (!catalog?.menus) return [];
    const keyword = search.trim().toLowerCase();

    return catalog.menus.filter((item) => {
      const matchesSearch =
        !keyword ||
        item.name.toLowerCase().includes(keyword) ||
        item.tenant.name.toLowerCase().includes(keyword) ||
        item.category.name.toLowerCase().includes(keyword);
      const matchesTenant = !selectedTenantSlug || item.tenant.slug === selectedTenantSlug;
      const matchesCategory = !selectedCategorySlug || item.category.slug === selectedCategorySlug;
      return matchesSearch && matchesTenant && matchesCategory;
    });
  }, [catalog?.menus, search, selectedTenantSlug, selectedCategorySlug]);

  return (
    <main className="px-4 pb-36 pt-3 md:px-0 md:pb-24 md:pt-6">
      {unreadReadyNotif && unreadReadyNotif.data.order_code && (
        <Link
          className="mb-3 flex items-center justify-between gap-3 rounded-2xl border border-status-ready-fg/30 bg-status-ready-bg px-4 py-3 text-status-ready-fg transition hover:opacity-95"
          to={`/orders/${unreadReadyNotif.data.order_code}`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-status-ready-fg text-white">
              <Icon name="bell" size={16} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-extrabold">{unreadReadyNotif.title}</p>
              <p className="truncate text-[11px] font-semibold text-espresso/80">
                Kode ambil: {unreadReadyNotif.data.pickup_code} · Ketuk untuk lihat bukti
              </p>
            </div>
          </div>
          <Icon name="chevron" size={16} />
        </Link>
      )}

      {/* PBI-12: Banner Konteks Mode Pesanan (Meja QR vs Pre-Order Kelas) */}
      {isPreOrderRoute ? (
        <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl border border-chili/20 bg-status-received-bg px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-chili text-white">
              <Icon name="clock" size={17} />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-espresso">Mode Pre-Order dari Kelas</p>
              <p className="text-[11px] font-semibold text-ink-secondary">
                Pilih jadwal ambil saat istirahat (08.00–16.00) di halaman Checkout.
              </p>
            </div>
          </div>
          <Link
            className="shrink-0 rounded-full bg-white px-3 py-1.5 text-[11px] font-extrabold text-espresso shadow-xs transition hover:bg-honey-soft"
            to="/canteen"
          >
            Di kantin
          </Link>
        </div>
      ) : tableNumber ? (
        <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl border border-espresso/12 bg-honey-soft px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-espresso text-honey">
              <Icon name="pin" size={17} />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-espresso">
                Self-Order · Meja #{tableNumber}
              </p>
              <p className="text-[11px] font-semibold text-ink-warm">
                Terdeteksi dari QR meja kantin · pesan langsung tanpa antre.
              </p>
            </div>
          </div>
          <Link
            className="shrink-0 rounded-full bg-white px-3 py-1.5 text-[11px] font-extrabold text-espresso shadow-xs transition hover:bg-cream"
            to="/preorder"
          >
            Pre-Order
          </Link>
        </div>
      ) : (
        <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl border border-espresso/8 bg-white px-4 py-2.5">
          <span className="flex items-center gap-2 text-xs font-bold text-ink-secondary">
            <Icon name="pin" size={15} />
            Mode Self-Order Kantin
          </span>
          <Link
            className="inline-flex items-center gap-1 rounded-full bg-status-received-bg px-3 py-1 text-[11px] font-extrabold text-chili transition hover:bg-honey-soft hover:text-espresso"
            to="/preorder"
          >
            <Icon name="clock" size={12} />
            Pre-Order dari kelas
          </Link>
        </div>
      )}

      <ActiveOrderBanner orders={activeOrders} />

      <section className="relative overflow-hidden rounded-[24px] bg-honey p-5 md:rounded-[30px] md:p-8 lg:p-10">
        <div className="md:flex md:items-center md:justify-between md:gap-8">
          <div className="md:max-w-xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.11em] text-espresso">
              <span className="h-2 w-2 rounded-full bg-chili" />
              {isPreOrderRoute ? "Pre-Order dari kelas" : "Tanpa antre, tanpa instal"}
            </span>
            <h1 className="mt-3 text-[30px] font-extrabold leading-[1.04] tracking-[-0.055em] text-espresso md:text-[40px] lg:text-[44px]">
              Makan enak,
              <br />
              waktu tetap aman.
            </h1>
            <p className="mt-2.5 text-xs font-medium leading-5 text-ink-warm md:text-sm md:leading-6">
              Pesan dari banyak stan kantin sekaligus, bayar sekali lewat QRIS, lalu ambil saat
              siap.
            </p>
            <div className="mt-4 flex items-center gap-3 md:mt-6">
              <a
                className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-espresso px-4 py-2.5 text-xs font-extrabold text-white transition hover:-translate-y-0.5 hover:bg-espresso-hover md:px-5 md:text-sm"
                href="#menu"
              >
                Mulai pesan
                <span className="grid h-5 w-5 place-items-center rounded-full bg-white/15">
                  <Icon name="chevron" size={13} />
                </span>
              </a>
              <span className="flex items-center gap-1.5 text-xs font-bold text-espresso md:text-sm">
                <Icon name="clock" size={15} />
                Hemat 20 menit
              </span>
            </div>
          </div>

          <div className="hidden shrink-0 rounded-[24px] bg-espresso/95 p-5 text-white shadow-[0_18px_40px_rgba(75,33,24,0.22)] md:block md:w-72 lg:w-80">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-honey">
              Kantin Universitas Dinamika
            </p>
            <p className="mt-2 text-lg font-extrabold leading-snug">
              1 Keranjang · Multi-Stan · 1× QRIS
            </p>
            <p className="mt-1.5 text-xs font-medium leading-5 text-white/75">
              Pantau status masak dapur secara langsung dan ambil pesananmu tanpa antre panjang di
              jam istirahat.
            </p>
          </div>
        </div>
      </section>

      <section aria-label="Cara kerja EatSy" className="mt-5 grid gap-2.5 md:mt-6 md:grid-cols-3 md:gap-4">
        {[
          ["01", "Pilih sesukamu", "Menu seluruh stan dalam satu layar"],
          ["02", "Kumpulkan di 1 keranjang", "Subtotal otomatis terpisah per stan"],
          ["03", "Ambil tanpa antre", "Pantau status lalu tunjukkan kode ambil"],
        ].map(([number, title, description]) => (
          <div
            className="flex items-center gap-3.5 rounded-2xl border border-espresso/8 bg-white p-3.5"
            key={number}
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-honey-soft text-xs font-black text-espresso">
              {number}
            </span>
            <div>
              <p className="text-sm font-extrabold text-espresso">{title}</p>
              <p className="mt-0.5 text-xs font-medium text-ink-muted">{description}</p>
            </div>
          </div>
        ))}
      </section>

      <section className="mt-9" id="menu">
        <div className="md:flex md:items-end md:justify-between md:gap-6">
          <div>
            <div className="flex items-center justify-between gap-2 md:justify-start md:gap-3">
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-chili">
                {selectedTenant ? "Katalog stan" : "Lagi populer di kantin"}
              </p>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-ink-secondary shadow-xs">
                <span
                  className={`h-2 w-2 rounded-full ${
                    isRealtimeConnected ? "bg-status-ready-fg" : "bg-honey"
                  }`}
                />
                {isRealtimeConnected ? "Stok live" : "Stok auto-sync"}
              </span>
            </div>
            <h2 className="mt-1.5 text-[28px] font-extrabold leading-tight tracking-[-0.045em] text-espresso md:text-[32px]">
              {selectedTenant ? selectedTenant.name : "Mau makan apa hari ini?"}
            </h2>
          </div>

          <label className="mt-4 flex h-12 w-full items-center gap-3 rounded-full border border-espresso/12 bg-white px-4 text-ink-muted focus-within:border-espresso md:mt-0 md:max-w-sm">
            <Icon name="search" size={19} />
            <input
              aria-label="Cari menu atau stan"
              className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-espresso outline-none placeholder:text-ink-subtle"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari menu, kategori, atau stan..."
              value={search}
            />
            {search && (
              <button
                aria-label="Hapus pencarian"
                className="grid h-7 w-7 place-items-center rounded-full bg-cream-soft text-ink-secondary"
                onClick={() => setSearch("")}
                type="button"
              >
                <Icon name="close" size={14} />
              </button>
            )}
          </label>
        </div>

        {isLoading && (
          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, index) => (
              <MenuCardSkeleton key={index} />
            ))}
          </div>
        )}

        {isError && (
          <div className="mt-6">
            <ErrorState
              message={
                error instanceof Error
                  ? error.message
                  : "Katalog kantin gagal dimuat. Pastikan server API berjalan."
              }
              onRetry={() => void refetch()}
            />
          </div>
        )}

        {!isLoading && !isError && catalog && (
          <>
            <TenantFilterStrip
              onSelect={(slug) => {
                setSelectedTenantSlug(slug);
                setSelectedCategorySlug(null);
              }}
              selectedSlug={selectedTenantSlug}
              tenants={catalog.tenants}
              totalMenuCount={catalog.menus.length}
            />

            <div className="mt-5 flex gap-2 overflow-x-auto pb-2" role="tablist">
              <button
                aria-selected={selectedCategorySlug === null}
                className={`min-h-11 whitespace-nowrap rounded-full px-5 py-2 text-xs font-extrabold transition ${
                  selectedCategorySlug === null
                    ? "bg-espresso text-white"
                    : "border border-espresso/12 bg-white text-ink-secondary hover:border-espresso/30"
                }`}
                onClick={() => setSelectedCategorySlug(null)}
                role="tab"
                type="button"
              >
                Semua
              </button>
              {catalog.categories.map((category) => (
                <button
                  aria-selected={selectedCategorySlug === category.slug}
                  className={`min-h-11 whitespace-nowrap rounded-full px-5 py-2 text-xs font-extrabold transition ${
                    selectedCategorySlug === category.slug
                      ? "bg-espresso text-white"
                      : "border border-espresso/12 bg-white text-ink-secondary hover:border-espresso/30"
                  }`}
                  key={category.id}
                  onClick={() => setSelectedCategorySlug(category.slug)}
                  role="tab"
                  type="button"
                >
                  {category.name}
                </button>
              ))}
            </div>

            {filteredMenus.length === 0 ? (
              <div className="mt-5">
                <EmptyState
                  actionLabel="Reset filter"
                  description="Coba kata pencarian lain atau pilih kategori dan stan yang berbeda."
                  icon="search"
                  onAction={() => {
                    setSearch("");
                    setSelectedTenantSlug(null);
                    setSelectedCategorySlug(null);
                  }}
                  title="Menu belum ditemukan"
                />
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
                {filteredMenus.map((item) => (
                  <MenuCard
                    item={item}
                    key={item.id}
                    onAdd={() => updateItem(item.id, 1, item.stock)}
                    onRemove={() => updateItem(item.id, -1, item.stock)}
                    quantity={cartItems[item.id] ?? 0}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}
