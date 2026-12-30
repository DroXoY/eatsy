import { useMemo, useState } from "react";
import { TenantFormModal } from "@/features/admin/TenantFormModal";
import {
  useAdminTenants,
  useCreateAdminTenant,
  useUpdateAdminTenant,
} from "@/features/admin/useAdmin";
import { ApiError } from "@/services/apiClient";
import { Icon } from "@/shared/components/Icon";
import { EmptyState, ErrorState } from "@/shared/components/States";
import type { AdminTenant } from "@/shared/types/api";
import { formatOperatingHours, formatRupiah } from "@/shared/utils/format";
import { formatCommissionPercent } from "@/shared/utils/schedule";

type ActiveFilter = "all" | "active" | "inactive";

export function AdminTenantsPage() {
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState<AdminTenant | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const { data: tenants, isLoading, isError, error, refetch } = useAdminTenants();
  const createTenant = useCreateAdminTenant();
  const updateTenant = useUpdateAdminTenant();

  const filteredTenants = useMemo(() => {
    const list = tenants ?? [];
    const keyword = search.trim().toLowerCase();

    return list.filter((tenant) => {
      const matchesStatus =
        activeFilter === "all" ||
        (activeFilter === "active" && tenant.is_active) ||
        (activeFilter === "inactive" && !tenant.is_active);

      const matchesKeyword =
        !keyword ||
        tenant.name.toLowerCase().includes(keyword) ||
        (tenant.specialty ?? "").toLowerCase().includes(keyword) ||
        (tenant.owner?.name ?? "").toLowerCase().includes(keyword) ||
        (tenant.owner?.email ?? "").toLowerCase().includes(keyword);

      return matchesStatus && matchesKeyword;
    });
  }, [tenants, search, activeFilter]);

  const handleOpenCreate = () => {
    setFormError(null);
    setEditingTenant(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (tenant: AdminTenant) => {
    setFormError(null);
    setEditingTenant(tenant);
    setModalOpen(true);
  };

  if (isLoading) {
    return (
      <main className="space-y-5">
        <div className="h-32 animate-pulse rounded-[26px] bg-sand/70" />
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div className="h-48 animate-pulse rounded-[22px] bg-white" key={idx} />
          ))}
        </div>
      </main>
    );
  }

  if (isError || !tenants) {
    return (
      <main>
        <ErrorState
          message={
            error instanceof Error ? error.message : "Gagal memuat daftar stan tenant."
          }
          onRetry={() => void refetch()}
        />
      </main>
    );
  }

  return (
    <main className="space-y-6">
      <section className="flex flex-col justify-between gap-4 rounded-[26px] bg-honey p-6 sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-chili">
            Manajemen Mitra
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-[-0.045em] text-espresso sm:text-3xl">
            Kelola Stan Tenant Kantin
          </h1>
          <p className="mt-1 text-xs font-semibold text-ink-warm">
            Daftarkan stan baru + akun pemilik, atur tarif komisi dan jam operasional, atau
            nonaktifkan stan dari katalog publik.
          </p>
        </div>

        <button
          className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-espresso px-5 text-xs font-extrabold text-white transition hover:bg-espresso-hover"
          onClick={handleOpenCreate}
          type="button"
        >
          <Icon name="plus" size={16} />
          Tambah stan tenant
        </button>
      </section>

      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex h-11 flex-1 items-center gap-2.5 rounded-full border border-espresso/12 bg-white px-4 text-ink-muted focus-within:border-espresso sm:max-w-md">
          <Icon name="search" size={17} />
          <input
            aria-label="Cari nama stan atau pemilik"
            className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-espresso outline-none placeholder:text-ink-subtle"
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari stan, spesialisasi, atau email pemilik..."
            value={search}
          />
        </label>

        <div className="flex flex-wrap gap-1.5" role="tablist">
          {(
            [
              ["all", `Semua (${tenants.length})`],
              ["active", `Aktif (${tenants.filter((t) => t.is_active).length})`],
              ["inactive", `Nonaktif (${tenants.filter((t) => !t.is_active).length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              aria-selected={activeFilter === id}
              className={`min-h-10 rounded-full px-4 text-xs font-extrabold transition ${
                activeFilter === id
                  ? "bg-espresso text-white"
                  : "border border-espresso/12 bg-white text-ink-secondary hover:border-espresso/30"
              }`}
              key={id}
              onClick={() => setActiveFilter(id)}
              role="tab"
              type="button"
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {filteredTenants.length === 0 ? (
        <EmptyState
          actionLabel="Tambah stan baru"
          description="Tidak ada stan tenant yang cocok dengan kata kunci atau filter status saat ini."
          eyebrow="Daftar Tenant"
          icon="store"
          onAction={handleOpenCreate}
          title="Stan tenant tidak ditemukan"
        />
      ) : (
        <section className="grid gap-4 lg:grid-cols-2">
          {filteredTenants.map((tenant) => {
            const isTogglingThis =
              updateTenant.isPending && updateTenant.variables?.tenantId === tenant.id;
            return (
              <article
                className={`flex flex-col justify-between rounded-[24px] border bg-white p-5 shadow-[0_8px_24px_rgba(75,33,24,0.05)] transition ${
                  tenant.is_active ? "border-espresso/8" : "border-stone-300 bg-stone-50"
                }`}
                key={tenant.id}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-sm font-black text-espresso"
                        style={{ backgroundColor: tenant.badge_color }}
                      >
                        {tenant.initials}
                      </span>
                      <div>
                        <h2 className="text-base font-extrabold text-espresso">{tenant.name}</h2>
                        <p className="text-xs font-semibold text-ink-muted">
                          {tenant.specialty ?? "Stan kantin kampus"}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                          tenant.is_active
                            ? "bg-status-ready-bg text-status-ready-fg"
                            : "bg-stone-200 text-stone-700"
                        }`}
                      >
                        {tenant.is_active ? "Aktif di katalog" : "Nonaktif (Tersembunyi)"}
                      </span>
                      <span className="text-[11px] font-bold text-ink-muted">
                        {tenant.is_open ? "Sedang buka" : "Sedang tutup"}
                      </span>
                    </div>
                  </div>

                  <dl className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-cream p-3.5 text-xs sm:grid-cols-4">
                    <div>
                      <dt className="text-[11px] font-semibold text-ink-muted">Jam buka</dt>
                      <dd className="mt-0.5 font-extrabold tabular-nums text-espresso">
                        {formatOperatingHours(tenant.open_time, tenant.close_time)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-semibold text-ink-muted">Komisi</dt>
                      <dd className="mt-0.5 font-extrabold tabular-nums text-chili">
                        {formatCommissionPercent(tenant.commission_rate_bps)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-semibold text-ink-muted">Menu / Order</dt>
                      <dd className="mt-0.5 font-extrabold tabular-nums text-espresso">
                        {tenant.menus_count ?? 0} / {tenant.tenant_orders_count ?? 0}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-semibold text-ink-muted">Saldo escrow</dt>
                      <dd className="mt-0.5 font-black tabular-nums text-status-ready-fg">
                        {formatRupiah(tenant.current_balance)}
                      </dd>
                    </div>
                  </dl>

                  {tenant.owner && (
                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-secondary">
                      <span className="inline-flex items-center gap-1 font-bold text-espresso">
                        <Icon name="user" size={13} />
                        {tenant.owner.name}
                      </span>
                      <span className="font-medium text-ink-muted">{tenant.owner.email}</span>
                      {tenant.bank_name && (
                        <span className="rounded-full bg-cream-soft px-2 py-0.5 text-[11px] font-bold text-espresso">
                          {tenant.bank_name} {tenant.bank_account_number ?? ""}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-espresso/8 pt-3.5">
                  <button
                    className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full border border-espresso/15 bg-white px-4 text-xs font-extrabold text-espresso transition hover:bg-cream-soft"
                    onClick={() => handleOpenEdit(tenant)}
                    type="button"
                  >
                    <Icon name="edit" size={14} />
                    Edit profil & komisi
                  </button>

                  <button
                    className={`inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-extrabold transition disabled:opacity-60 ${
                      tenant.is_active
                        ? "bg-status-received-bg text-danger hover:bg-danger hover:text-white"
                        : "bg-status-ready-bg text-status-ready-fg hover:bg-status-ready-fg hover:text-white"
                    }`}
                    disabled={isTogglingThis}
                    onClick={() =>
                      updateTenant.mutate({
                        tenantId: tenant.id,
                        payload: { is_active: !tenant.is_active },
                      })
                    }
                    type="button"
                  >
                    <Icon name="shield" size={14} />
                    {isTogglingThis
                      ? "Memproses..."
                      : tenant.is_active
                        ? "Nonaktifkan stan"
                        : "Aktifkan stan"}
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      <TenantFormModal
        editingTenant={editingTenant}
        errorMessage={formError}
        isOpen={modalOpen}
        isSubmitting={createTenant.isPending || updateTenant.isPending}
        onClose={() => {
          setModalOpen(false);
          setEditingTenant(null);
          setFormError(null);
        }}
        onCreate={(payload) => {
          setFormError(null);
          createTenant.mutate(payload, {
            onSuccess: () => {
              setModalOpen(false);
              setFormError(null);
            },
            onError: (err) => {
              setFormError(
                err instanceof ApiError ? err.message : "Gagal mendaftarkan tenant baru.",
              );
            },
          });
        }}
        onUpdate={(tenantId, payload) => {
          setFormError(null);
          updateTenant.mutate(
            { tenantId, payload },
            {
              onSuccess: () => {
                setModalOpen(false);
                setEditingTenant(null);
                setFormError(null);
              },
              onError: (err) => {
                setFormError(
                  err instanceof ApiError ? err.message : "Gagal memperbarui data tenant.",
                );
              },
            },
          );
        }}
      />
    </main>
  );
}
