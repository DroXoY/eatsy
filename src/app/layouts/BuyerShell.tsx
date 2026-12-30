import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuthStore } from "@/features/auth/authStore";
import { useCartStore } from "@/features/cart/cartStore";
import { useCatalog } from "@/features/catalog/useCatalog";
import { useStudentOrders } from "@/features/tracking/useOrders";
import { Brand } from "@/shared/components/Brand";
import { Icon, type IconName } from "@/shared/components/Icon";
import { calculateLocalCartSummary } from "@/shared/utils/cart";
import { formatRupiah } from "@/shared/utils/format";
import { isActiveOrder } from "@/shared/utils/order";

export function BuyerShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const cartMap = useCartStore((state) => state.items);
  const orderType = useCartStore((state) => state.orderType);
  const tableNumber = useCartStore((state) => state.tableNumber);

  const { data: catalog } = useCatalog();
  const { data: studentOrders } = useStudentOrders();
  const cartSummary = calculateLocalCartSummary(cartMap, catalog?.menus ?? []);
  const activeOrderCount = (studentOrders ?? []).filter(isActiveOrder).length;

  const isCatalogRoute =
    location.pathname === "/canteen" || location.pathname === "/preorder";

  const navItems: Array<{
    to: string;
    label: string;
    icon: IconName;
    active: boolean;
    badge: number;
  }> = [
    {
      to: orderType === "pre_order" ? "/preorder" : "/canteen",
      label: "Beranda",
      icon: "home",
      active: isCatalogRoute,
      badge: 0,
    },
    {
      to: "/history",
      label: "Pesanan",
      icon: "history",
      active:
        location.pathname === "/history" ||
        location.pathname.startsWith("/orders/") ||
        location.pathname.startsWith("/checkout"),
      badge: activeOrderCount,
    },
    {
      to: "/cart",
      label: "Keranjang",
      icon: "bag",
      active: location.pathname === "/cart",
      badge: cartSummary.itemCount,
    },
  ];

  return (
    <div className="mx-auto min-h-screen max-w-[430px] overflow-x-hidden bg-cream text-espresso shadow-[0_0_70px_rgba(75,33,24,0.14)] md:max-w-none md:overflow-x-visible md:shadow-none">
      <header className="sticky top-0 z-40 border-b border-espresso/8 bg-cream/92 backdrop-blur-xl">
        <div className="flex h-16 items-center justify-between gap-2 px-4 md:mx-auto md:max-w-6xl md:gap-4 md:px-6 lg:px-8">
          <Brand to="/canteen" />

          <nav aria-label="Navigasi utama pembeli desktop" className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => (
              <Link
                aria-current={item.active ? "page" : undefined}
                className={`relative inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-xs font-extrabold transition ${
                  item.active
                    ? "bg-espresso text-white"
                    : "text-ink-secondary hover:bg-cream-soft hover:text-espresso"
                }`}
                key={item.to}
                to={item.to}
              >
                <Icon name={item.icon} size={16} />
                <span>{item.label}</span>
                {item.badge > 0 && (
                  <span
                    className={`grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[10px] font-black ${
                      item.active ? "bg-honey text-espresso" : "bg-chili text-white"
                    }`}
                  >
                    {item.badge > 9 ? "9+" : item.badge}
                  </span>
                )}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {tableNumber && orderType === "self_order" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-honey-soft px-2.5 py-1 text-[11px] font-extrabold text-espresso">
                <Icon name="pin" size={12} />
                Meja {tableNumber}
              </span>
            )}
            {orderType === "pre_order" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-status-received-bg px-2.5 py-1 text-[11px] font-extrabold text-chili">
                <Icon name="clock" size={12} />
                Pre-Order
              </span>
            )}

            {user ? (
              <button
                aria-label="Buka profil akun"
                className={`grid h-11 w-11 place-items-center rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-espresso md:flex md:h-10 md:w-auto md:items-center md:gap-2 md:px-3.5 ${
                  location.pathname === "/profile"
                    ? "bg-espresso text-white"
                    : "bg-honey text-espresso hover:bg-honey/85"
                }`}
                onClick={() => navigate("/profile")}
                type="button"
              >
                <Icon name="user" size={19} />
                <span className="hidden max-w-[120px] truncate text-xs font-extrabold md:inline">
                  {user.name}
                </span>
              </button>
            ) : (
              <Link
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-espresso px-3.5 text-xs font-extrabold text-white transition hover:bg-espresso-hover md:px-4"
                to="/login"
              >
                <Icon name="user" size={15} />
                Masuk
              </Link>
            )}
          </div>
        </div>
      </header>

      <div className="md:mx-auto md:max-w-6xl md:px-6 lg:px-8">
        <Outlet />
      </div>

      {isCatalogRoute && cartSummary.itemCount > 0 && (
        <div className="fixed bottom-[78px] left-1/2 z-50 w-full max-w-[430px] -translate-x-1/2 px-4 md:bottom-6 md:left-auto md:right-6 md:w-[360px] md:max-w-none md:translate-x-0 md:px-0">
          <button
            aria-label={`Buka keranjang dengan ${cartSummary.itemCount} item dari ${cartSummary.tenantCount} stan, total ${formatRupiah(cartSummary.total)}`}
            className="flex w-full items-center gap-3 rounded-[20px] border border-white/10 bg-espresso p-2.5 pl-3 text-left text-white shadow-[0_14px_40px_rgba(75,33,24,0.32)] transition hover:-translate-y-0.5"
            onClick={() => navigate("/cart")}
            type="button"
          >
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-honey text-base font-black tabular-nums text-espresso">
              {cartSummary.itemCount}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-extrabold">Lihat keranjang</span>
              <span className="mt-0.5 block truncate text-[11px] font-semibold text-white/65">
                {cartSummary.itemCount} item · {cartSummary.tenantCount} stan
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-honey">
                Total
              </span>
              <span className="mt-0.5 block text-sm font-black tabular-nums">
                {formatRupiah(cartSummary.total)}
              </span>
            </span>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/10">
              <Icon name="chevron" size={15} />
            </span>
          </button>
        </div>
      )}

      <nav
        aria-label="Navigasi utama pembeli"
        className="fixed bottom-0 left-1/2 z-50 grid w-full max-w-[430px] -translate-x-1/2 grid-cols-3 border-t border-espresso/8 bg-white/96 px-2 pb-[max(8px,env(safe-area-inset-bottom))] pt-2 shadow-[0_-10px_35px_rgba(75,33,24,0.10)] backdrop-blur-xl md:hidden"
      >
        {navItems.map((item) => (
          <Link
            aria-current={item.active ? "page" : undefined}
            className={`relative flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-xl py-1 text-[11px] font-extrabold transition ${
              item.active ? "text-chili" : "text-ink-muted hover:text-espresso"
            }`}
            key={item.to}
            to={item.to}
          >
            <span
              className={`relative grid h-8 w-10 place-items-center rounded-xl ${
                item.active ? "bg-honey-soft text-espresso" : ""
              }`}
            >
              <Icon name={item.icon} size={18} />
              {item.badge > 0 && (
                <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-chili px-1 text-[10px] font-black text-white ring-2 ring-white">
                  {item.badge > 9 ? "9+" : item.badge}
                </span>
              )}
            </span>
            <span className="truncate">{item.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
