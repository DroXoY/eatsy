import { Icon } from "@/shared/components/Icon";
import type { TenantSummary } from "@/shared/types/api";

export function TenantFilterStrip({
  tenants,
  totalMenuCount,
  selectedSlug,
  onSelect,
}: {
  tenants: TenantSummary[];
  totalMenuCount: number;
  selectedSlug: string | null;
  onSelect: (slug: string | null) => void;
}) {
  return (
    <div className="mt-7">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm font-extrabold text-espresso">Pilih stan</p>
        <p className="text-xs font-semibold text-ink-muted">
          {tenants.filter((tenant) => tenant.is_open).length} dari {tenants.length} stan buka
        </p>
      </div>

      <div className="flex gap-3 overflow-x-auto pb-2">
        <button
          className={`flex min-w-[158px] items-center gap-3 rounded-2xl border p-3 text-left transition ${
            selectedSlug === null
              ? "border-espresso bg-espresso text-white"
              : "border-espresso/8 bg-white text-espresso hover:border-espresso/25"
          }`}
          onClick={() => onSelect(null)}
          type="button"
        >
          <span
            className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${
              selectedSlug === null ? "bg-honey text-espresso" : "bg-honey-soft text-espresso"
            }`}
          >
            <Icon name="store" size={20} />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-extrabold">Semua stan</span>
            <span
              className={`mt-0.5 block text-[11px] font-semibold ${
                selectedSlug === null ? "text-white/65" : "text-ink-muted"
              }`}
            >
              {totalMenuCount} menu tersedia
            </span>
          </span>
        </button>

        {tenants.map((tenant) => {
          const active = selectedSlug === tenant.slug;
          return (
            <button
              className={`flex min-w-[208px] items-center gap-3 rounded-2xl border p-3 text-left transition ${
                active
                  ? "border-espresso bg-espresso text-white"
                  : "border-espresso/8 bg-white text-espresso hover:-translate-y-0.5 hover:border-espresso/25"
              }`}
              key={tenant.id}
              onClick={() => onSelect(tenant.slug)}
              type="button"
            >
              <span
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-xs font-black text-espresso"
                style={{ backgroundColor: tenant.badge_color }}
              >
                {tenant.initials}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="truncate text-sm font-extrabold">{tenant.name}</span>
                  {!tenant.is_open && (
                    <span className="shrink-0 rounded-full bg-status-done-bg px-1.5 py-0.5 text-[10px] font-extrabold text-ink-secondary">
                      Tutup
                    </span>
                  )}
                </span>
                <span
                  className={`mt-0.5 block truncate text-[11px] font-semibold ${
                    active ? "text-white/65" : "text-ink-muted"
                  }`}
                >
                  {tenant.specialty || "Menu kantin"}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
