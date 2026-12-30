import { type FormEvent, useState } from "react";
import { CreateSettlementModal } from "@/features/admin/CreateSettlementModal";
import {
  useAdminSettlements,
  useCreateAdminSettlement,
  useUpdateAdminSettlement,
} from "@/features/admin/useAdmin";
import { Icon } from "@/shared/components/Icon";
import { ModalOverlay } from "@/shared/components/ModalOverlay";
import { EmptyState, ErrorState } from "@/shared/components/States";
import type { SettlementRecord } from "@/shared/types/api";
import { formatRupiah } from "@/shared/utils/format";
import {
  formatShortDate,
  formatShortDateTime,
  SETTLEMENT_STATUS_META,
} from "@/shared/utils/order";

export function AdminSettlementsPage() {
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [createOpen, setCreateOpen] = useState(false);
  const [preselectedTenantId, setPreselectedTenantId] = useState<number | null>(null);
  const [payingSettlement, setPayingSettlement] = useState<SettlementRecord | null>(null);
  const [proofReference, setProofReference] = useState("");

  const { data, isLoading, isError, error, refetch } = useAdminSettlements({
    status: statusFilter || undefined,
  });
  const createSettlement = useCreateAdminSettlement();
  const updateSettlement = useUpdateAdminSettlement();

  const handleConfirmPaid = (e: FormEvent) => {
    e.preventDefault();
    if (!payingSettlement || proofReference.trim() === "") return;
    updateSettlement.mutate(
      {
        settlementId: payingSettlement.id,
        payload: {
          status: "paid",
          proof_reference: proofReference.trim(),
        },
      },
      {
        onSuccess: () => {
          setPayingSettlement(null);
          setProofReference("");
        },
      },
    );
  };

  if (isLoading && !data) {
    return (
      <main className="space-y-5">
        <div className="h-40 animate-pulse rounded-[28px] bg-sand/70" />
        <div className="grid gap-3 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div className="h-32 animate-pulse rounded-2xl bg-white" key={idx} />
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
            error instanceof Error ? error.message : "Gagal memuat data pencairan dana tenant."
          }
          onRetry={() => void refetch()}
        />
      </main>
    );
  }

  const { settlements, tenants } = data;

  return (
    <main className="space-y-6">
      <section className="rounded-[28px] bg-espresso p-6 text-white">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-honey">
              <Icon name="wallet" size={13} />
              Pencairan Dana Tenant
            </span>
            <h1 className="mt-3 text-2xl font-extrabold tracking-[-0.04em] sm:text-3xl">
              Manajemen Settlement
            </h1>
            <p className="mt-1 text-xs font-medium text-white/70">
              Buat jadwal pencairan saldo escrow ke rekening stan dan catat nomor bukti transfer
              saat dana selesai dicairkan.
            </p>
          </div>

          <button
            className="inline-flex min-h-11 items-center gap-2 self-start rounded-full bg-honey px-5 text-xs font-extrabold text-espresso transition hover:bg-white sm:self-auto"
            onClick={() => {
              setPreselectedTenantId(null);
              setCreateOpen(true);
            }}
            type="button"
          >
            <Icon name="plus" size={16} />
            Buat Pencairan Baru
          </button>
        </div>
      </section>

      {/* Ringkasan Saldo Escrow per Stan */}
      <section className="rounded-[24px] border border-espresso/8 bg-white p-5">
        <h2 className="text-sm font-extrabold uppercase tracking-[0.12em] text-chili">
          Saldo Escrow Siap Cair per Stan
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {tenants.map((tenant) => (
            <div
              className="flex flex-col justify-between rounded-2xl border border-espresso/8 bg-cream p-4"
              key={tenant.id}
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <span
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-xs font-black text-espresso"
                    style={{ backgroundColor: tenant.badge_color }}
                  >
                    {tenant.initials}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-espresso">{tenant.name}</p>
                    <p className="truncate text-[11px] font-semibold text-ink-muted">
                      {tenant.bank_name && tenant.bank_account_number
                        ? `${tenant.bank_name} · ${tenant.bank_account_number}`
                        : "Rekening belum diatur"}
                    </p>
                  </div>
                </div>

                <div className="mt-3 space-y-1.5 border-t border-espresso/8 pt-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-ink-muted">Total saldo</span>
                    <span className="font-bold tabular-nums text-espresso">
                      {formatRupiah(tenant.current_balance)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-ink-muted">Tertahan di escrow</span>
                    <span className="font-bold tabular-nums text-status-cooking-fg">
                      {formatRupiah(tenant.escrow_held_amount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-espresso/8 pt-1.5">
                    <span className="text-[11px] font-bold text-espresso">Siap dicairkan</span>
                    <span className="font-black tabular-nums text-status-ready-fg">
                      {formatRupiah(tenant.available_balance)}
                    </span>
                  </div>
                </div>
              </div>

              <button
                className="mt-3 min-h-10 w-full rounded-full bg-espresso text-xs font-extrabold text-white transition hover:bg-espresso-hover disabled:cursor-not-allowed disabled:bg-ink-subtle"
                disabled={tenant.available_balance <= 0}
                onClick={() => {
                  setPreselectedTenantId(tenant.id);
                  setCreateOpen(true);
                }}
                type="button"
              >
                {tenant.available_balance > 0
                  ? "Cairkan Saldo"
                  : tenant.escrow_held_amount > 0
                    ? "Tertahan di Escrow (Belum Diambil)"
                    : "Saldo Rp0 / Menunggu Proses"}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Tabel Riwayat & Status Settlement */}
      <section className="rounded-[24px] border border-espresso/8 bg-white p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-chili">
              Riwayat pencairan
            </p>
            <h2 className="mt-0.5 text-lg font-extrabold text-espresso">
              Daftar Settlement ({settlements.length})
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5" role="tablist">
            {(
              [
                ["", "Semua"],
                ["pending", "Menunggu"],
                ["processing", "Diproses"],
                ["paid", "Sudah Cair"],
                ["failed", "Gagal"],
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

        {settlements.length === 0 ? (
          <div className="mt-5">
            <EmptyState
              description="Belum ada catatan pencairan dana untuk filter yang dipilih."
              eyebrow="Settlement"
              icon="wallet"
              title="Belum ada data pencairan"
            />
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-espresso/10 text-[11px] font-extrabold uppercase tracking-wider text-ink-muted">
                  <th className="py-3 pr-3">Kode & Periode</th>
                  <th className="px-3 py-3">Stan & Rekening</th>
                  <th className="px-3 py-3 text-right">Nominal Cair</th>
                  <th className="px-3 py-3">Status & Bukti</th>
                  <th className="py-3 pl-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-espresso/8">
                {settlements.map((item) => {
                  const statusMeta = SETTLEMENT_STATUS_META[item.status];
                  const isPending = item.status === "pending";
                  const isProcessing = item.status === "processing";
                  const busy =
                    updateSettlement.isPending &&
                    updateSettlement.variables?.settlementId === item.id;

                  return (
                    <tr className="hover:bg-cream/60" key={item.id}>
                      <td className="py-3.5 pr-3 align-top">
                        <p className="font-extrabold text-espresso">{item.settlement_code}</p>
                        <p className="mt-0.5 text-[11px] font-semibold text-ink-muted">
                          {formatShortDate(item.period_start)} – {formatShortDate(item.period_end)}
                        </p>
                      </td>
                      <td className="px-3 py-3.5 align-top">
                        <p className="font-bold text-espresso">
                          {item.tenant?.name ?? `Stan #${item.tenant_id}`}
                        </p>
                        <p className="mt-0.5 text-[11px] font-medium text-ink-muted">
                          {item.tenant?.bank_name && item.tenant?.bank_account_number
                            ? `${item.tenant.bank_name} ${item.tenant.bank_account_number}`
                            : "Tanpa rekening"}
                        </p>
                      </td>
                      <td className="px-3 py-3.5 text-right align-top">
                        <p className="font-black tabular-nums text-espresso">
                          {formatRupiah(item.net_payout_amount)}
                        </p>
                        <p className="mt-0.5 text-[10px] font-semibold text-ink-muted">
                          Kotor {formatRupiah(item.gross_amount)}
                        </p>
                      </td>
                      <td className="px-3 py-3.5 align-top">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-extrabold ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                        {item.proof_reference && (
                          <p className="mt-1 text-[11px] font-bold text-espresso">
                            Ref: {item.proof_reference}
                          </p>
                        )}
                        {item.paid_at && (
                          <p className="text-[10px] font-medium text-ink-muted">
                            {formatShortDateTime(item.paid_at)}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 pl-3 text-right align-top">
                        {(isPending || isProcessing) ? (
                          <div className="flex flex-wrap justify-end gap-1.5">
                            {isPending && (
                              <button
                                className="min-h-9 rounded-full border border-espresso/15 bg-cream px-3 text-[11px] font-extrabold text-espresso transition hover:bg-honey-soft disabled:opacity-50"
                                disabled={busy}
                                onClick={() =>
                                  updateSettlement.mutate({
                                    settlementId: item.id,
                                    payload: { status: "processing" },
                                  })
                                }
                                type="button"
                              >
                                Proses
                              </button>
                            )}
                            <button
                              className="min-h-9 rounded-full bg-status-ready-fg px-3 text-[11px] font-extrabold text-white transition hover:opacity-90 disabled:opacity-50"
                              disabled={busy}
                              onClick={() => {
                                setPayingSettlement(item);
                                setProofReference(item.proof_reference ?? "");
                              }}
                              type="button"
                            >
                              Tandai Lunas
                            </button>
                            <button
                              className="min-h-9 rounded-full bg-status-received-bg px-3 text-[11px] font-extrabold text-danger transition hover:opacity-85 disabled:opacity-50"
                              disabled={busy}
                              onClick={() =>
                                updateSettlement.mutate({
                                  settlementId: item.id,
                                  payload: { status: "failed" },
                                })
                              }
                              type="button"
                            >
                              Gagal
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] font-semibold text-ink-subtle">Selesai</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <CreateSettlementModal
        isOpen={createOpen}
        isSubmitting={createSettlement.isPending}
        onClose={() => setCreateOpen(false)}
        onSubmit={(payload) => {
          createSettlement.mutate(payload, {
            onSuccess: () => setCreateOpen(false),
          });
        }}
        preselectedTenantId={preselectedTenantId}
        tenants={tenants}
      />

      {/* Modal Input Nomor Bukti Transfer saat menandai Lunas */}
      <ModalOverlay
        closeOnBackdrop={!updateSettlement.isPending}
        isOpen={Boolean(payingSettlement)}
        labelledBy="mark-paid-title"
        onClose={() => {
          setPayingSettlement(null);
          setProofReference("");
        }}
        panelClassName="max-w-md"
      >
        {payingSettlement && (
          <>
            <h2 className="text-xl font-extrabold text-espresso" id="mark-paid-title">
              Konfirmasi Transfer Lunas
            </h2>
            <p className="mt-1 text-xs font-medium text-ink-secondary">
              Settlement <strong>{payingSettlement.settlement_code}</strong> sebesar{" "}
              <strong>{formatRupiah(payingSettlement.net_payout_amount)}</strong> akan memotong
              saldo escrow tenant dan mencatat mutasi pencairan dana pada buku besar tenant.
            </p>

            <form className="mt-4 space-y-4" onSubmit={handleConfirmPaid}>
              <div>
                <label className="block text-xs font-extrabold text-ink-secondary" htmlFor="proof-ref">
                  Nomor Referensi / Bukti Transfer Bank
                </label>
                <input
                  className="mt-1.5 min-h-11 w-full rounded-2xl border border-espresso/14 bg-cream-input px-3.5 text-sm font-bold text-espresso outline-none focus:border-espresso"
                  id="proof-ref"
                  onChange={(e) => setProofReference(e.target.value)}
                  placeholder="Contoh: TRF-BCA-20261230-001"
                  required
                  type="text"
                  value={proofReference}
                />
              </div>

              <div className="flex gap-2">
                <button
                  className="min-h-11 flex-1 rounded-full border border-espresso/14 bg-white text-xs font-extrabold text-ink-secondary hover:bg-cream"
                  onClick={() => {
                    setPayingSettlement(null);
                    setProofReference("");
                  }}
                  type="button"
                >
                  Batal
                </button>
                <button
                  className="min-h-11 flex-1 rounded-full bg-status-ready-fg text-xs font-extrabold text-white transition hover:opacity-90 disabled:opacity-55"
                  disabled={updateSettlement.isPending || proofReference.trim() === ""}
                  type="submit"
                >
                  {updateSettlement.isPending ? "Memproses..." : "Konfirmasi Lunas"}
                </button>
              </div>
            </form>
          </>
        )}
      </ModalOverlay>
    </main>
  );
}
