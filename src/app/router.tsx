import { lazy, Suspense, type ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { BuyerShell } from "@/app/layouts/BuyerShell";
import { OperationalShell } from "@/app/layouts/OperationalShell";
import { LoginPage } from "@/features/auth/LoginPage";
import { ProfilePage } from "@/features/auth/ProfilePage";
import { RegisterPage } from "@/features/auth/RegisterPage";
import { useAuthStore } from "@/features/auth/authStore";
import { CartPage } from "@/features/cart/CartPage";
import { CatalogPage } from "@/features/catalog/CatalogPage";
import { CheckoutPage } from "@/features/checkout/CheckoutPage";
import { HistoryPage } from "@/features/history/HistoryPage";
import { OrderTrackingPage } from "@/features/tracking/OrderTrackingPage";
import type { UserRole } from "@/shared/types/api";

const TenantDashboardPage = lazy(() =>
  import("@/features/tenant-menu/TenantDashboardPage").then((m) => ({
    default: m.TenantDashboardPage,
  })),
);
const ManageMenuPage = lazy(() =>
  import("@/features/tenant-menu/ManageMenuPage").then((m) => ({
    default: m.ManageMenuPage,
  })),
);
const TenantFinancePage = lazy(() =>
  import("@/features/finance/TenantFinancePage").then((m) => ({
    default: m.TenantFinancePage,
  })),
);
const AdminOverviewPage = lazy(() =>
  import("@/features/admin/AdminOverviewPage").then((m) => ({
    default: m.AdminOverviewPage,
  })),
);
const AdminTenantsPage = lazy(() =>
  import("@/features/admin/AdminTenantsPage").then((m) => ({
    default: m.AdminTenantsPage,
  })),
);
const AdminSettlementsPage = lazy(() =>
  import("@/features/admin/AdminSettlementsPage").then((m) => ({
    default: m.AdminSettlementsPage,
  })),
);
const AdminRefundsPage = lazy(() =>
  import("@/features/admin/AdminRefundsPage").then((m) => ({
    default: m.AdminRefundsPage,
  })),
);

function RouteLoadingFallback() {
  return (
    <div
      aria-live="polite"
      className="flex min-h-[60vh] items-center justify-center bg-cream px-4 text-xs font-extrabold text-ink-muted"
      role="status"
    >
      Memuat halaman...
    </div>
  );
}

export function RequireAuth({
  allowedRoles,
  children,
}: {
  allowedRoles?: UserRole[];
  children: ReactNode;
}) {
  const location = useLocation();
  const hydrated = useAuthStore((state) => state.hydrated);
  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);

  if (!hydrated) {
    return <RouteLoadingFallback />;
  }

  if (!token || !user) {
    const redirectState =
      location.pathname === "/profile" ? undefined : { from: location.pathname };
    return <Navigate replace state={redirectState} to="/login" />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    if (user.role === "tenant_owner") return <Navigate replace to="/tenant" />;
    if (user.role === "admin") return <Navigate replace to="/admin" />;
    return <Navigate replace to="/canteen" />;
  }

  return <>{children}</>;
}

function ProfileRouteShell() {
  const hydrated = useAuthStore((state) => state.hydrated);
  const user = useAuthStore((state) => state.user);
  if (!hydrated) return <RouteLoadingFallback />;
  if (!user) return <Navigate replace to="/login" />;
  return user.role === "student" ? <BuyerShell /> : <OperationalShell />;
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          <Route element={<Navigate replace to="/canteen" />} path="/" />

          <Route element={<LoginPage />} path="/login" />
          <Route element={<RegisterPage />} path="/register" />

          <Route element={<BuyerShell />}>
            <Route element={<CatalogPage />} path="/canteen" />
            <Route element={<CatalogPage />} path="/preorder" />
            <Route element={<CartPage />} path="/cart" />
            <Route element={<HistoryPage />} path="/history" />
          </Route>

          <Route
            element={
              <RequireAuth allowedRoles={["student"]}>
                <BuyerShell />
              </RequireAuth>
            }
          >
            <Route element={<CheckoutPage />} path="/checkout" />
            <Route element={<CheckoutPage />} path="/checkout/:orderCode" />
            <Route element={<OrderTrackingPage />} path="/orders/:orderCode" />
          </Route>

          <Route
            element={
              <RequireAuth>
                <ProfileRouteShell />
              </RequireAuth>
            }
          >
            <Route element={<ProfilePage />} path="/profile" />
          </Route>

          <Route
            element={
              <RequireAuth allowedRoles={["tenant_owner"]}>
                <OperationalShell />
              </RequireAuth>
            }
          >
            <Route element={<TenantDashboardPage />} path="/tenant" />
            <Route element={<ManageMenuPage />} path="/tenant/menus" />
            <Route element={<TenantFinancePage />} path="/tenant/finance" />
          </Route>

          <Route
            element={
              <RequireAuth allowedRoles={["admin"]}>
                <OperationalShell />
              </RequireAuth>
            }
          >
            <Route element={<AdminOverviewPage />} path="/admin" />
            <Route element={<AdminTenantsPage />} path="/admin/tenants" />
            <Route element={<AdminSettlementsPage />} path="/admin/settlements" />
            <Route element={<AdminRefundsPage />} path="/admin/refunds" />
          </Route>

          <Route element={<Navigate replace to="/canteen" />} path="*" />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
