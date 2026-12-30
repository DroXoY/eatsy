import { Link, useNavigate } from "react-router-dom";
import { useAuthStore } from "@/features/auth/authStore";
import { RefundStatusBadge } from "@/features/refunds/RefundStatusBadge";
import { useStudentOrders } from "@/features/tracking/useOrders";
import { BackButton } from "@/shared/components/BackButton";
import { Icon } from "@/shared/components/Icon";
import { EmptyState, ErrorState } from "@/shared/components/States";
import type { OrderDetail } from "@/shared/types/api";
import { formatRupiah } from "@/shared/utils/format";
import {
  formatShortDateTime,
  isActiveOrder,
  OVERALL_ORDER_STATUS_META,
  TENANT_ORDER_STATUS_META,
} from "@/shared/utils/order";

function OrderListCard({ order }: { order: OrderDetail }) {
  const meta = OVERALL_ORDER_STATUS_META[order.overall_status];
  const destination =
    order.payment_status === "pending"
      ? `/checkout/${order.order_code}`
      : `/orders/${order.order_code}`;

  return (
    <Link
      className="block rounded-[22px] border border-espresso/8 bg-white p-4 shadow-[0_8px_24px_rgba(75,33,24,0.05)] transition hover:-translate-y-0.5 hover:border-espresso/20"
      to={destination}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-extrabold text-espresso">{order.order_code}</p>
          <p className="mt-0.5 text-[11px] font-semibold text-ink-muted">
            {formatShortDateTime(order.created_at)} · {order.tenant_orders.length} stan
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold ${meta.badgeClass}`}
        >
          {meta.label}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {order.tenant_orders.map((sub) => {
          const subMeta = TENANT_ORDER_STATUS_META[sub.status];
          return (
            <div className="inline-flex flex-wrap items-center gap-1" key={sub.id}>
              <span className="inline-flex items-center gap-1 rounded-full bg-cream px-2.5 py-1 text-[11px] font-bold text-espresso">
                <span>{sub.tenant?.name ?? `Stan #${sub.tenant_id}`}</span>
                <span className="text-ink-muted">({sub.pickup_code})</span>
                <span className="text-chili">· {subMeta.label}</span>
              </span>
              {sub.refund && <RefundStatusBadge status={sub.refund.status} />}
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-espresso/8 pt-2.5">
        <span className="text-sm font-black tabular-nums text-espresso">
          {formatRupiah(order.total_amount)}
        </span>
        <span className="inline-flex items-center gap-1 text-xs font-extrabold text-chili">
          {order.payment_status === "pending" ? "Bayar QRIS" : "Lihat detail"}
          <Icon name="chevron" size={14} />
        </span>
      </div>
    </Link>
  );
}

export function HistoryPage() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const { data: orders, isLoading, isError, error, refetch } = useStudentOrders();

  if (!user) {
    return (
      <main className="px-4 pb-28 pt-5 md:px-0 md:pb-14 md:pt-6">
        <BackButton label="Kembali ke beranda" onClick={() => navigate("/canteen")} />
        <div className="mt-6">
          <EmptyState
            actionLabel="Masuk akun mahasiswa"
            description="Masuk terlebih dahulu untuk melihat status pesanan aktif dan riwayat transaksi QRIS kamu."
            eyebrow="Pesanan & Riwayat"
            icon="history"
            onAction={() => navigate("/login", { state: { from: "/history" } })}
            title="Masuk untuk melacak pesanan"
          />
        </div>
      </main>
    );
  }

  if (user.role !== "student") {
    const dashboardTarget = user.role === "admin" ? "/admin" : "/tenant";
    const dashboardLabel =
      user.role === "admin" ? "Kembali ke Panel Admin" : "Kembali ke KDS Tenant";
    return (
      <main className="px-4 pb-28 pt-5 md:px-0 md:pb-14 md:pt-6">
        <BackButton label="Kembali ke beranda" onClick={() => navigate("/canteen")} />
        <div className="mt-6">
          <EmptyState
            actionLabel={dashboardLabel}
            description="Halaman riwayat & pelacakan pesanan khusus untuk akun mahasiswa. Kelola transaksi kantin melalui panel operasional peranmu."
            eyebrow="Khusus Mahasiswa"
            icon="history"
            onAction={() => navigate(dashboardTarget)}
            title="Riwayat pesanan tidak tersedia untuk akun ini"
          />
        </div>
      </main>
    );
  }

  const activeOrders = (orders ?? []).filter(isActiveOrder);
  const pastOrders = (orders ?? []).filter((order) => !isActiveOrder(order));

  return (
    <main className="space-y-6 px-4 pb-28 pt-5 md:px-0 md:pb-14 md:pt-6">
      <BackButton label="Kembali ke beranda" onClick={() => navigate("/canteen")} />

      <div>
        <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-chili">
          Pesanan & Riwayat
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-[-0.05em] text-espresso">
          Pesanan kamu
        </h1>
      </div>

      {isLoading && (
        <div className="grid gap-3 md:grid-cols-2 md:gap-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div className="h-32 animate-pulse rounded-[22px] bg-white" key={idx} />
          ))}
        </div>
      )}

      {isError && (
        <ErrorState
          message={error instanceof Error ? error.message : "Gagal memuat daftar pesanan."}
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && !isError && (orders?.length ?? 0) === 0 && (
        <EmptyState
          actionLabel="Jelajahi katalog"
          description="Belum ada transaksi pesanan. Pilih menu dari stan favoritmu dan bayar sekali lewat QRIS."
          icon="history"
          onAction={() => navigate("/canteen")}
          title="Belum ada transaksi pesanan"
        />
      )}

      {activeOrders.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xs font-extrabold uppercase tracking-[0.13em] text-chili">
            Pesanan aktif ({activeOrders.length})
          </h2>
          <div className="grid gap-3 md:grid-cols-2 md:gap-4">
            {activeOrders.map((order) => (
              <OrderListCard key={order.id} order={order} />
            ))}
          </div>
        </section>
      )}

      {pastOrders.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xs font-extrabold uppercase tracking-[0.13em] text-ink-muted">
            Riwayat selesai & dibatalkan ({pastOrders.length})
          </h2>
          <div className="grid gap-3 md:grid-cols-2 md:gap-4">
            {pastOrders.map((order) => (
              <OrderListCard key={order.id} order={order} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
