import { type FormEvent, useEffect, useState } from "react";
import { Icon } from "@/shared/components/Icon";
import { ModalOverlay } from "@/shared/components/ModalOverlay";
import type { AdminSettlementTenantBalance } from "@/shared/types/api";
import { formatRupiah } from "@/shared/utils/format";

function todayIsoDate(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

interface CreateSettlementModalProps {
  isOpen: boolean;
  isSubmitting: boolean;
  tenants: AdminSettlementTenantBalance[];
  preselectedTenantId?: number | null;
  onClose: () => void;
  onSubmit: (payload: {
    tenant_id: number;
    period_start: string;
    period_end: string;
    net_payout_amount?: number | null;
  }) => void;
}

export function CreateSettlementModal({
  isOpen,
  isSubmitting,
  tenants,
  preselectedTenantId,
  onClose,
  onSubmit,
}: CreateSettlementModalProps) {
  const today = todayIsoDate();
  const [tenantId, setTenantId] = useState<number>(0);
  const [periodStart, setPeriodStart] = useState<string>(today);
  const [periodEnd, setPeriodEnd] = useState<string>(today);
  const [customAmount, setCustomAmount] = useState<string>("");

  useEffect(() => {
    if (!isOpen) return;
    const defaultTenant =
      tenants.find((t) => t.id === preselectedTenantId) ??
      tenants.find((t) => t.available_balance > 0) ??
      tenants[0];
    setTenantId(defaultTenant?.id ?? 0);
    setPeriodStart(today);
    setPeriodEnd(today);
    setCustomAmount(defaultTenant && defaultTenant.available_balance > 0 ? String(defaultTenant.available_balance) : "");
  }, [isOpen, preselectedTenantId, tenants, today]);

  if (!isOpen) return null;

  const selectedTenant = tenants.find((t) => t.id === tenantId) ?? null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!tenantId) return;
    const parsedAmount = customAmount.trim() !== "" ? Number(customAmount) : null;
    onSubmit({
      tenant_id: tenantId,
      period_start: periodStart,
      period_end: periodEnd,
      net_payout_amount: parsedAmount && Number.isFinite(parsedAmount) ? Math.floor(parsedAmount) : null,
    });
  };

  return (
    <ModalOverlay
      closeOnBackdrop={!isSubmitting}
      isOpen={isOpen}
      labelledBy="create-settlement-title"
      onClose={onClose}
      panelClassName="max-w-md"
    >
      <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.13em] text-chili">
              Pencairan Dana Tenant
            </p>
            <h2
              className="mt-1 text-xl font-extrabold tracking-[-0.03em] text-espresso"
              id="create-settlement-title"
            >
              Buat Settlement Baru
            </h2>
          </div>
          <button
            aria-label="Tutup modal settlement"
            className="grid h-10 w-10 place-items-center rounded-full bg-cream-soft text-espresso transition hover:bg-honey-soft"
            onClick={onClose}
            type="button"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
          <div>
            <label className="block text-xs font-extrabold text-ink-secondary" htmlFor="stl-tenant">
              Pilih Stan Tenant
            </label>
            <select
              className="mt-1.5 min-h-11 w-full rounded-2xl border border-espresso/14 bg-cream-input px-3.5 text-sm font-bold text-espresso outline-none focus:border-espresso"
              id="stl-tenant"
              onChange={(e) => {
                const nextId = Number(e.target.value);
                setTenantId(nextId);
                const nextTenant = tenants.find((t) => t.id === nextId);
                setCustomAmount(
                  nextTenant && nextTenant.available_balance > 0
                    ? String(nextTenant.available_balance)
                    : "",
                );
              }}
              required
              value={tenantId}
            >
              {tenants.map((tenant) => (
                <option key={tenant.id} value={tenant.id}>
                  {tenant.name} (Tersedia: {formatRupiah(tenant.available_balance)})
                </option>
              ))}
            </select>
          </div>

          {selectedTenant && (
            <div className="space-y-1.5 rounded-2xl bg-cream p-3.5 text-xs">
              <div className="flex justify-between">
                <span className="font-semibold text-ink-muted">Saldo siap cair (sudah diambil)</span>
                <span className="font-black tabular-nums text-status-ready-fg">
                  {formatRupiah(selectedTenant.available_balance)}
                </span>
              </div>
              {selectedTenant.escrow_held_amount > 0 && (
                <div className="flex justify-between">
                  <span className="font-semibold text-ink-muted">
                    Tertahan di escrow (belum diambil)
                  </span>
                  <span className="font-bold tabular-nums text-status-cooking-fg">
                    {formatRupiah(selectedTenant.escrow_held_amount)}
                  </span>
                </div>
              )}
              <p className="pt-1 text-[11px] font-semibold text-ink-secondary">
                {selectedTenant.bank_name && selectedTenant.bank_account_number
                  ? `Rekening: ${selectedTenant.bank_name} ${selectedTenant.bank_account_number} (${selectedTenant.bank_account_name ?? selectedTenant.name})`
                  : "Rekening tujuan belum diisi pada profil tenant."}
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-extrabold text-ink-secondary" htmlFor="stl-start">
                Periode Mulai
              </label>
              <input
                className="mt-1.5 min-h-11 w-full rounded-2xl border border-espresso/14 bg-cream-input px-3 text-xs font-bold text-espresso outline-none focus:border-espresso"
                id="stl-start"
                max={periodEnd}
                onChange={(e) => setPeriodStart(e.target.value)}
                required
                type="date"
                value={periodStart}
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold text-ink-secondary" htmlFor="stl-end">
                Periode Akhir
              </label>
              <input
                className="mt-1.5 min-h-11 w-full rounded-2xl border border-espresso/14 bg-cream-input px-3 text-xs font-bold text-espresso outline-none focus:border-espresso"
                id="stl-end"
                max={today}
                min={periodStart}
                onChange={(e) => setPeriodEnd(e.target.value)}
                required
                type="date"
                value={periodEnd}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-extrabold text-ink-secondary" htmlFor="stl-amount">
              Nominal Pencairan (IDR)
            </label>
            <input
              className="mt-1.5 min-h-11 w-full rounded-2xl border border-espresso/14 bg-cream-input px-3.5 text-sm font-black tabular-nums text-espresso outline-none focus:border-espresso"
              id="stl-amount"
              max={selectedTenant?.available_balance ?? undefined}
              min={1}
              onChange={(e) => setCustomAmount(e.target.value)}
              placeholder="Kosongkan untuk hitung otomatis"
              type="number"
              value={customAmount}
            />
            <p className="mt-1 text-[11px] font-medium text-ink-muted">
              Tidak boleh melebihi saldo tersedia tenant. Saldo baru terpotong saat status ditandai
              Sudah Dicairkan.
            </p>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              className="min-h-11 flex-1 rounded-full border border-espresso/14 bg-white text-xs font-extrabold text-ink-secondary transition hover:bg-cream"
              onClick={onClose}
              type="button"
            >
              Batal
            </button>
            <button
              className="min-h-11 flex-1 rounded-full bg-espresso text-xs font-extrabold text-white transition hover:bg-espresso-hover disabled:opacity-55"
              disabled={isSubmitting || !selectedTenant || selectedTenant.available_balance <= 0}
              type="submit"
            >
              {isSubmitting ? "Menyimpan..." : "Buat Pencairan"}
            </button>
          </div>
        </form>
    </ModalOverlay>
  );
}
