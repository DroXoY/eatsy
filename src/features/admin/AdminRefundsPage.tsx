import { useMemo, useState } from "react";
import { useAdminRefunds, useUpdateAdminRefund } from "@/features/admin/useAdmin";
import { RefundStatusBadge } from "@/features/refunds/RefundStatusBadge";
import { Icon } from "@/shared/components/Icon";
import { EmptyState, ErrorState } from "@/shared/components/States";
import { formatRupiah } from "@/shared/utils/format";
import { formatShortDateTime } from "@/shared/utils/order";

export function AdminRefundsPage() {
  const [statusFilter, setStatusFilter] = useState<string>("");
  const { data: refunds, isLoading, isError, error, refetch } = useAdminRefunds();
  const updateRefund = useUpdateAdminRefund();

  const filteredRefunds = useMemo(() => {
    const list = refunds ?? [];
    if (!statusFilter) return list;
    return list.filter((r) => r.status === statusFilter);
  }, [refunds, statusFilter]);

  if (isLoading && !refunds) {
    return (
      <main className="space-y-5">
        <div className="h-40 animate-pulse rounded-[28px] bg-sand/70" />
        <div className="h-80 animate-pulse rounded-[24px] bg-white" />
      </main>
    );
  }

  if (isError || !refunds) {
    return (
      <main>
        <ErrorState
          message={
            error instanceof Error ? error.message : "Gagal memuat daftar pengajuan refund."
          }
          onRetry={() => void refetch()}
        />
      </main>
    );
  }

  const requestedCount = refunds.filter((r) => r.status === "requested").length;
  const approvedCount = refunds.filter((r) => r.status === "approved").length;

  return (
    <main className="space-y-6">
      <section className="rounded-[28px] bg-espresso p-6 text-white">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-honey">
              <Icon name="refund" size={13} />
              Pembatalan & Refund Parsial
            </span>
            <h1 className="mt-3 text-2xl font-extrabold tracking-[-0.04em] sm:text-3xl">
              Kelola Pengajuan Refund
            </h1>
            <p className="mt-1 text-xs font-medium text-white/70">
              Setujui atau tolak pengajuan pembatalan mahasiswa, lalu tandai dana selesai
              dikembalikan setelah proses pengembalian QRIS/transfer tuntas.
            </p>
          </div>

          <button
            className="inline-flex min-h-11 items-center gap-2 self-start rounded-full border border-white/15 bg-white/10 px-4 text-xs font-extrabold text-white transition hover:bg-white/20 sm:self-auto"
            onClick={() => void refetch()}
            type="button"
          >
            <Icon name="refresh" size={15} />
            Refresh
          </button>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <span className="rounded-full bg-honey px-3.5 py-1 text-xs font-extrabold text-espresso">
            {requestedCount} menunggu persetujuan
          </span>
          <span className="rounded-full bg-white/12 px-3.5 py-1 text-xs font-extrabold text-white">
            {approvedCount} siap dikembalikan dananya
          </span>
        </div>
      </section>

      <section className="rounded-[24px] border border-espresso/8 bg-white p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-chili">
              Antrean & riwayat
            </p>
            <h2 className="mt-0.5 text-lg font-extrabold text-espresso">
              Daftar Refund ({filteredRefunds.length})
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5" role="tablist">
            {(
              [
                ["", "Semua"],
                ["requested", "Diajukan"],
                ["approved", "Disetujui"],
                ["processed", "Dana Dikembalikan"],
                ["rejected", "Ditolak"],
              ] as const
            ).map(([val, label]) => (
              <button
                aria-selected={statusFilter === val}
                className={`min-h-9 rounded-full px-3.5 text-xs font-extrabold transition ${
                  statusFilter === val
                    ? "bg-espresso text-white"
                    : "border border-espresso/12 bg-cream text-ink-secondary hover:border-espresso/30"
                }`}
                key={val}
                onClick={() => setStatusFilter(val)}
                role="tab"
                type="button"
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filteredRefunds.length === 0 ? (
          <div className="mt-5">
            <EmptyState
              description="Belum ada pengajuan atau riwayat refund parsial pada filter status yang dipilih."
              eyebrow="Refund Parsial"
              icon="refund"
              title="Belum ada data refund"
            />
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {filteredRefunds.map((refund) => {
              const busy =
                updateRefund.isPending && updateRefund.variables?.refundId === refund.id;
              return (
                <article
                  className="rounded-2xl border border-espresso/10 bg-cream p-4 transition hover:border-espresso/20"
                  key={refund.id}
                >
                  <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-start">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-espresso">
                          {refund.order_code ?? `Order #${refund.order_id}`}
                        </span>
                        {refund.pickup_code && (
                          <span className="rounded-lg bg-white px-2 py-0.5 text-xs font-black text-chili">
                            {refund.pickup_code}
                          </span>
                        )}
                        <RefundStatusBadge status={refund.status} />
                      </div>

                      <p className="text-xs font-bold text-espresso">
                        Stan: {refund.tenant?.name ?? "-"} · Pemesan:{" "}
                        {refund.customer?.name ?? "Mahasiswa"}
                        {refund.customer?.nim ? ` (${refund.customer.nim})` : ""}
                      </p>

                      <p className="text-xs font-medium text-ink-secondary">
                        <strong>Alasan:</strong> {refund.reason}
                      </p>

                      {refund.items && refund.items.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {refund.items.map((item) => (
                            <span
                              className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-ink-secondary"
                              key={item.id}
                            >
                              {item.quantity}× {item.menu_name}
                            </span>
                          ))}
                        </div>
                      )}

                      <p className="text-[11px] font-semibold text-ink-muted">
                        Diajukan oleh {refund.requester?.name ?? "-"} pada{" "}
                        {formatShortDateTime(refund.created_at)}
                        {refund.processed_at
                          ? ` · Dana dikembalikan ${formatShortDateTime(refund.processed_at)}`
                          : ""}
                      </p>
                    </div>

                    <div className="flex flex-col items-start gap-2.5 lg:items-end">
                      <div className="lg:text-right">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                          Nominal Refund
                        </p>
                        <p className="text-xl font-black tabular-nums text-danger">
                          {formatRupiah(refund.amount)}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {refund.status === "requested" && (
                          <>
                            <button
                              className="min-h-10 rounded-full bg-espresso px-4 text-xs font-extrabold text-white transition hover:bg-espresso-hover disabled:opacity-50"
                              disabled={busy}
                              onClick={() =>
                                updateRefund.mutate({ refundId: refund.id, status: "approved" })
                              }
                              type="button"
                            >
                              {busy ? "Memproses..." : "Setujui"}
                            </button>
                            <button
                              className="min-h-10 rounded-full border border-danger/25 bg-white px-4 text-xs font-extrabold text-danger transition hover:bg-status-received-bg disabled:opacity-50"
                              disabled={busy}
                              onClick={() =>
                                updateRefund.mutate({ refundId: refund.id, status: "rejected" })
                              }
                              type="button"
                            >
                              Tolak
                            </button>
                          </>
                        )}

                        {refund.status === "approved" && (
                          <button
                            className="min-h-10 rounded-full bg-status-ready-fg px-4 text-xs font-extrabold text-white transition hover:opacity-90 disabled:opacity-50"
                            disabled={busy}
                            onClick={() =>
                              updateRefund.mutate({ refundId: refund.id, status: "processed" })
                            }
                            type="button"
                          >
                            {busy ? "Memproses..." : "Tandai Dana Dikembalikan"}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
