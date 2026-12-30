import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuthStore } from "@/features/auth/authStore";
import { Brand } from "@/shared/components/Brand";
import { Icon, type IconName } from "@/shared/components/Icon";

interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  active: boolean;
}

export function OperationalShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.role === "admin";

  const desktopNavItems: NavItem[] = isAdmin
    ? [
        {
          to: "/admin",
          label: "Overview",
          icon: "shield",
          active: location.pathname === "/admin",
        },
        {
          to: "/admin/tenants",
          label: "Tenant",
          icon: "store",
          active: location.pathname.startsWith("/admin/tenants"),
        },
        {
          to: "/admin/settlements",
          label: "Settlement",
          icon: "wallet",
          active: location.pathname.startsWith("/admin/settlements"),
        },
        {
          to: "/admin/refunds",
          label: "Refund",
          icon: "refund",
          active: location.pathname.startsWith("/admin/refunds"),
        },
        {
          to: "/canteen",
          label: "Katalog",
          icon: "home",
          active: location.pathname === "/canteen",
        },
      ]
    : [
        {
          to: "/tenant",
          label: "KDS Dapur",
          icon: "chef",
          active: location.pathname === "/tenant",
        },
        {
          to: "/tenant/menus",
          label: "Kelola Menu",
          icon: "store",
          active: location.pathname === "/tenant/menus",
        },
        {
          to: "/tenant/finance",
          label: "Keuangan",
          icon: "wallet",
          active: location.pathname.startsWith("/tenant/finance"),
        },
      ];

  const mobileBottomNavItems: NavItem[] = isAdmin
    ? desktopNavItems.filter((item) => item.to !== "/canteen")
    : [
        ...desktopNavItems,
        {
          to: "/profile",
          label: "Profil",
          icon: "user",
          active: location.pathname === "/profile",
        },
      ];

  const roleBadgeLabel = isAdmin
    ? "Panel Admin"
    : user?.tenant?.name || "Panel Tenant";

  // Unified Sticky Top Navigation Bar (konsisten dengan BuyerShell pada tablet & desktop)
  return (
    <div className="min-h-screen bg-cream text-espresso">
      <header className="sticky top-0 z-40 border-b border-espresso/8 bg-cream/92 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 md:gap-4 md:px-6 lg:px-8">
          <div className="flex shrink-0 items-center gap-2.5">
            <Brand to={isAdmin ? "/admin" : "/tenant"} />
            <span className="hidden rounded-full bg-honey-soft px-3 py-1 text-[11px] font-extrabold text-espresso xl:inline-flex">
              {roleBadgeLabel}
            </span>
          </div>

          <nav
            aria-label={isAdmin ? "Navigasi admin desktop" : "Navigasi operasional tenant"}
            className="hidden items-center gap-1 md:flex"
          >
            {desktopNavItems.map((item) => (
              <Link
                aria-current={item.active ? "page" : undefined}
                className={`inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-full px-3 text-xs font-extrabold transition lg:px-4 ${
                  item.active
                    ? "bg-espresso text-white"
                    : "text-ink-secondary hover:bg-cream-soft hover:text-espresso"
                }`}
                key={item.to}
                to={item.to}
              >
                <Icon name={item.icon} size={16} />
                <span>{item.label}</span>
              </Link>
            ))}
          </nav>

          <button
            aria-label="Buka profil akun"
            className={`grid h-11 w-11 shrink-0 place-items-center rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-espresso md:flex md:h-10 md:w-auto md:items-center md:gap-2 md:px-3.5 ${
              location.pathname === "/profile"
                ? "bg-espresso text-white"
                : "bg-honey text-espresso hover:bg-honey/85"
            }`}
            onClick={() => navigate("/profile")}
            type="button"
          >
            <Icon name="user" size={19} />
            <span className="hidden max-w-[120px] truncate text-xs font-extrabold lg:inline">
              {user?.name ?? (isAdmin ? "Admin" : "Tenant")}
            </span>
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 pb-24 pt-5 md:px-6 md:pb-12 md:pt-6 lg:px-8">
        <Outlet />
      </div>

      <nav
        aria-label={isAdmin ? "Navigasi admin mobile" : "Navigasi operasional mobile"}
        className="fixed bottom-0 left-0 right-0 z-50 grid grid-cols-4 border-t border-espresso/8 bg-white/96 px-2 pb-[max(8px,env(safe-area-inset-bottom))] pt-2 shadow-[0_-10px_35px_rgba(75,33,24,0.10)] backdrop-blur-xl md:hidden"
      >
        {mobileBottomNavItems.map((item) => (
          <Link
            aria-current={item.active ? "page" : undefined}
            className={`flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl py-1 text-[11px] font-extrabold transition ${
              item.active ? "text-chili" : "text-ink-muted"
            }`}
            key={item.to}
            to={item.to}
          >
            <span
              className={`grid h-8 w-10 place-items-center rounded-xl ${
                item.active ? "bg-honey-soft text-espresso" : ""
              }`}
            >
              <Icon name={item.icon} size={18} />
            </span>
            <span className="truncate">{item.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
