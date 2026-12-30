import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAdminOverview } from "@/features/admin/useAdmin";
import { Icon } from "@/shared/components/Icon";
import { EmptyState, ErrorState } from "@/shared/components/States";
import { formatOperatingHours, formatRupiah } from "@/shared/utils/format";
import {
  formatShortDateTime,
  formatShortTime,
  isActiveOrder,
  ORDER_PAYMENT_STATUS_META,
  OVERALL_ORDER_STATUS_META,
} from "@/shared/utils/order";
import { formatCommissionPercent } from "@/shared/utils/schedule";

type OrderFilter = "all" | "active" | "completed" | "cancelled";

export function AdminOverviewPage() {
  const [orderFilter, setOrderFilter] = useState<OrderFilter>("all");
  const { data, isLoading, isError, error, refetch, isRealtimeConnected } = useAdminOverview();

  const filteredOrders = useMemo(() => {
    const orders = data?.recent_orders ?? [];
    if (orderFilter === "active") return orders.filter(isActiveOrder);
    if (orderFilter === "completed") {
      return orders.filter((order) => order.overall_status === "completed");
    }
    if (orderFilter === "cancelled") {
      return orders.filter(
        (order) =>
          order.overall_status === "cancelled" ||
          order.payment_status === "expired" ||
          order.payment_status === "failed",
      );
    }
    return orders;
  }, [data?.recent_orders, orderFilter]);

  if (isLoading) {
    return (
      <main className="space-y-6">
        <div className="h-44 animate-pulse rounded-[28px] bg-sand/70" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div className="h-28 animate-pulse rounded-2xl bg-white" key={idx} />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-[24px] bg-white" />
      </main>
    );
  }

  if (isError || !data) {
    return (
      <main>
        <ErrorState
          message={
            error instanceof Error ? error.message : "Gagal memuat ringkasan operasional kantin."
          }
          onRetry={() => void refetch()}
        />
      </main>
    );
  }

  const { metrics, tenant_breakdown: tenantBreakdown } = data;

  return (
    <main className="space-y-6">
      <section className="rounded-[28px] bg-espresso p-6 text-white sm:p-7">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-honey">
                <Icon name="shield" size={13} />
                Pengelola Kantin Undika
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold text-white/90">
                <span
                  className={`h-2 w-2 rounded-full ${
                    isRealtimeConnected ? "bg-status-ready-fg" : "bg-honey"
                  }`}
                />
                {isRealtimeConnected ? "Monitoring Live WS" : "Auto-sync (6 dtk)"}
              </span>
            </div>
            <h1 className="mt-3 text-2xl font-extrabold tracking-[-0.045em] sm:text-3xl">
              Ringkasan Operasional Kantin
            </h1>
            <p className="mt-1 text-xs font-medium text-white/70">
              Pantau transaksi lintas stan secara langsung, GMV harian, komisi platform, dan status
              buka tenant.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              aria-label="Muat ulang data overview admin"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 text-xs font-extrabold text-white transition hover:bg-white/20"
              onClick={() => void refetch()}
              type="button"
            >
              <Icon name="refresh" size={15} />
              Refresh
            </button>
            <Link
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 text-xs font-extrabold text-white transition hover:bg-white/20"
              to="/admin/refunds"
            >
              <Icon name="refund" size={15} />
              Refund
              {(metrics.pending_refunds_count ?? 0) > 0 && (
                <span className="rounded-full bg-chili px-2 py-0.5 text-[10px] font-black text-white">
                  {metrics.pending_refunds_count}
                </span>
              )}
            </Link>
            <Link
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 text-xs font-extrabold text-white transition hover:bg-white/20"
              to="/admin/settlements"
            >
              <Icon name="wallet" size={15} />
              Settlement
              {(metrics.pending_settlements_count ?? 0) > 0 && (
                <span className="rounded-full bg-honey px-2 py-0.5 text-[10px] font-black text-espresso">
                  {metrics.pending_settlements_count}
                </span>
              )}
            </Link>
            <Link
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-honey px-5 text-xs font-extrabold text-espresso transition hover:bg-white"
              to="/admin/tenants"
            >
              <Icon name="store" size={15} />
              Kelola stan tenant
            </Link>
          </div>
        </div>
      </section>

      {/* KPI Grid */}
      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div className="rounded-[22px] border border-espresso/8 bg-white p-5 shadow-[0_8px_24px_rgba(75,33,24,0.04)]">
          <p className="text-xs font-bold text-ink-muted">GMV hari ini (Lunas)</p>
          <p className="mt-2 text-2xl font-black tabular-nums text-espresso">
            {formatRupiah(metrics.today_gmv_amount)}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-ink-muted">
            {metrics.today_paid_orders_count} dari {metrics.today_orders_count} transaksi hari ini
          </p>
        </div>

        <div className="rounded-[22px] border border-espresso/8 bg-white p-5 shadow-[0_8px_24px_rgba(75,33,24,0.04)]">
          <p className="text-xs font-bold text-ink-muted">Komisi & biaya layanan</p>
          <p className="mt-2 text-2xl font-black tabular-nums text-status-ready-fg">
            {formatRupiah(metrics.today_platform_revenue_amount)}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-ink-muted">
            Komisi {formatRupiah(metrics.today_commission_amount)} · Layanan{" "}
            {formatRupiah(metrics.today_service_fee_amount)}
          </p>
        </div>

        <div className="rounded-[22px] border border-espresso/8 bg-white p-5 shadow-[0_8px_24px_rgba(75,33,24,0.04)]">
          <p className="text-xs font-bold text-ink-muted">Transaksi berjalan</p>
          <p className="mt-2 text-2xl font-black tabular-nums text-chili">
            {metrics.active_orders_count}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-ink-muted">
            {metrics.in_progress_orders_count} sedang diproses / siap di dapur
          </p>
        </div>

        <div className="rounded-[22px] border border-espresso/8 bg-white p-5 shadow-[0_8px_24px_rgba(75,33,24,0.04)]">
          <p className="text-xs font-bold text-ink-muted">Stan aktif & buka</p>
          <p className="mt-2 text-2xl font-black tabular-nums text-espresso">
            {metrics.open_tenants_count}{" "}
            <span className="text-base font-bold text-ink-muted">
              / {metrics.active_tenants_count} aktif
            </span>
          </p>
          <p className="mt-1 text-[11px] font-semibold text-ink-muted">
            Total escrow: {formatRupiah(metrics.total_escrow_balance)}
          </p>
        </div>
      </section>

      {/* Ringkasan per Stan */}
      <section className="rounded-[24px] border border-espresso/8 bg-white p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-chili">
              Status tenant
            </p>
            <h2 className="mt-0.5 text-lg font-extrabold text-espresso">
              Performa & saldo escrow per stan
            </h2>
          </div>
          <Link
            className="text-xs font-extrabold text-chili hover:underline"
            to="/admin/tenants"
          >
            Lihat semua ({metrics.total_tenants_count})
          </Link>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {tenantBreakdown.map((tenant) => (
            <div
              className={`rounded-2xl border p-4 ${
                tenant.is_active
                  ? "border-espresso/8 bg-cream"
                  : "border-espresso/10 bg-stone-100 opacity-75"
              }`}
              key={tenant.id}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-xs font-black text-espresso"
                    style={{ backgroundColor: tenant.badge_color }}
                  >
                    {tenant.initials}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-espresso">{tenant.name}</p>
                    <p className="text-[11px] font-semibold text-ink-muted">
                      {formatOperatingHours(tenant.open_time, tenant.close_time)} · Komisi{" "}
                      {formatCommissionPercent(tenant.commission_rate_bps)}
                    </p>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                    !tenant.is_active
                      ? "bg-stone-200 text-stone-700"
                      : tenant.is_open
                        ? "bg-status-ready-bg text-status-ready-fg"
                        : "bg-status-received-bg text-danger"
                  }`}
                >
                  {!tenant.is_active ? "Nonaktif" : tenant.is_open ? "Buka" : "Tutup"}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-espresso/8 pt-3 text-xs">
                <div>
                  <span className="block text-[11px] font-semibold text-ink-muted">
                    Omzet hari ini ({tenant.today_orders_count})
                  </span>
                  <span className="font-black tabular-nums text-espresso">
                    {formatRupiah(tenant.today_gross_amount)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="block text-[11px] font-semibold text-ink-muted">
                    Saldo escrow
                  </span>
                  <span className="font-black tabular-nums text-status-ready-fg">
                    {formatRupiah(tenant.current_balance)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Tabel Transaksi Terbaru */}
      <section className="rounded-[24px] border border-espresso/8 bg-white p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-chili">
              Monitoring transaksi
            </p>
            <h2 className="mt-0.5 text-lg font-extrabold text-espresso">
              Daftar transaksi terbaru
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5" role="tablist">
            {(
              [
                ["all", "Semua"],
                ["active", "Berjalan"],
                ["completed", "Selesai"],
                ["cancelled", "Batal / Expired"],
              ] as const
            ).map(([id, label]) => (
              <button
                aria-selected={orderFilter === id}
                className={`min-h-9 rounded-full px-3.5 text-xs font-extrabold transition ${
                  orderFilter === id
                    ? "bg-espresso text-white"
                    : "border border-espresso/12 bg-cream text-ink-secondary hover:border-espresso/30"
                }`}
                key={id}
                onClick={() => setOrderFilter(id)}
                role="tab"
                type="button"
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filteredOrders.length === 0 ? (
          <div className="mt-5">
            <EmptyState
              description="Belum ada transaksi untuk filter status yang dipilih."
              eyebrow="Monitoring"
              icon="history"
              title="Belum ada data transaksi"
            />
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-espresso/10 text-[11px] font-extrabold uppercase tracking-wider text-ink-muted">
                  <th className="py-3 pr-3">Kode & Waktu</th>
                  <th className="px-3 py-3">Pemesan</th>
                  <th className="px-3 py-3">Mode</th>
                  <th className="px-3 py-3">Stan & Kode Ambil</th>
                  <th className="px-3 py-3 text-right">Total QRIS</th>
                  <th className="py-3 pl-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-espresso/8">
                {filteredOrders.map((order) => {
                  const overallMeta = OVERALL_ORDER_STATUS_META[order.overall_status];
                  return (
                    <tr className="hover:bg-cream/60" key={order.id}>
                      <td className="py-3.5 pr-3 align-top">
                        <p className="font-extrabold text-espresso">{order.order_code}</p>
                        <p className="mt-0.5 text-[11px] font-medium text-ink-muted">
                          {formatShortDateTime(order.created_at)}
                        </p>
                      </td>
                      <td className="px-3 py-3.5 align-top">
                        <p className="font-bold text-espresso">
                          {order.customer?.name ?? "Mahasiswa"}
                        </p>
                        {order.customer?.nim && (
                          <p className="mt-0.5 text-[11px] font-medium text-ink-muted">
                            NIM {order.customer.nim}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-3.5 align-top">
                        {order.pickup_mode === "scheduled" && order.scheduled_pickup_at ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-status-received-bg px-2.5 py-1 text-[11px] font-extrabold text-chili">
                            Pre-Order · {formatShortTime(order.scheduled_pickup_at)}
                          </span>
                        ) : order.table_number ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-honey-soft px-2.5 py-1 text-[11px] font-extrabold text-espresso">
                            Meja #{order.table_number}
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full bg-cream-soft px-2.5 py-1 text-[11px] font-bold text-ink-secondary">
                            Self-Order
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3.5 align-top">
                        <div className="flex flex-wrap gap-1.5">
                          {order.tenant_orders.map((sub) => (
                            <span
                              className="inline-flex items-center gap-1 rounded-lg bg-cream px-2 py-1 text-[11px] font-bold text-espresso"
                              key={sub.id}
                            >
                              {sub.tenant?.name ?? `Stan #${sub.tenant_id}`}
                              <span className="font-black text-chili">({sub.pickup_code})</span>
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-right align-top">
                        <p className="font-black tabular-nums text-espresso">
                          {formatRupiah(order.total_amount)}
                        </p>
                        <p className="mt-0.5 text-[10px] font-bold text-ink-muted">
                          {ORDER_PAYMENT_STATUS_META[order.payment_status]?.label ??
                            order.payment_status}
                        </p>
                      </td>
                      <td className="py-3.5 pl-3 text-right align-top">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-extrabold ${overallMeta.badgeClass}`}
                        >
                          {overallMeta.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
