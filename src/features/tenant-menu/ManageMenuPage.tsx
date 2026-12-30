import { useMemo, useState } from "react";
import { DeleteMenuDialog } from "@/features/tenant-menu/DeleteMenuDialog";
import { MenuFormDialog } from "@/features/tenant-menu/MenuFormDialog";
import { StockEditorSheet } from "@/features/tenant-menu/StockEditorSheet";
import { TenantMenuCard } from "@/features/tenant-menu/TenantMenuCard";
import {
  useCreateTenantMenu,
  useDeleteTenantMenu,
  useTenantMenus,
  useUpdateTenantMenu,
  useUpdateTenantMenuStock,
} from "@/features/tenant-menu/useTenantMenus";
import { Icon } from "@/shared/components/Icon";
import { EmptyState, ErrorState, MenuCardSkeleton } from "@/shared/components/States";
import type { MenuItem } from "@/shared/types/api";

type MenuFilter = "all" | "active" | "inactive" | "low-stock";

export function ManageMenuPage() {
  const { data, isLoading, isError, error, refetch } = useTenantMenus();
  const createMenu = useCreateTenantMenu();
  const updateMenu = useUpdateTenantMenu();
  const updateStock = useUpdateTenantMenuStock();
  const deleteMenu = useDeleteTenantMenu();

  const [filter, setFilter] = useState<MenuFilter>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editingMenu, setEditingMenu] = useState<MenuItem | null>(null);
  const [stockMenu, setStockMenu] = useState<MenuItem | null>(null);
  const [deletingMenu, setDeletingMenu] = useState<MenuItem | null>(null);

  const filteredMenus = useMemo(() => {
    const list = data?.menus ?? [];
    if (filter === "active") return list.filter((item) => item.is_available);
    if (filter === "inactive") return list.filter((item) => !item.is_available);
    if (filter === "low-stock") return list.filter((item) => item.stock <= 5);
    return list;
  }, [data?.menus, filter]);

  if (isLoading) {
    return (
      <main className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <MenuCardSkeleton key={idx} />
        ))}
      </main>
    );
  }

  if (isError || !data) {
    return (
      <main>
        <ErrorState
          message={
            error instanceof Error ? error.message : "Daftar menu tenant gagal dimuat."
          }
          onRetry={() => void refetch()}
        />
      </main>
    );
  }

  return (
    <main className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-chili">
            Katalog {data.tenant.name}
          </p>
          <h1 className="mt-1.5 text-3xl font-extrabold tracking-[-0.045em] text-espresso">
            Kelola menu & stok
          </h1>
          <p className="mt-1 text-xs font-medium text-ink-muted">
            {data.menus.length} menu terdaftar · perubahan langsung sinkron ke katalog pembeli.
          </p>
        </div>

        <button
          className="inline-flex min-h-11 w-fit items-center gap-2 rounded-full bg-espresso px-5 py-2.5 text-sm font-extrabold text-white transition hover:bg-espresso-hover"
          onClick={() => {
            setEditingMenu(null);
            setFormOpen(true);
          }}
          type="button"
        >
          <Icon name="plus" size={18} />
          Tambah menu
        </button>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {(
          [
            ["all", `Semua (${data.menus.length})`],
            ["active", `Aktif (${data.menus.filter((m) => m.is_available).length})`],
            ["inactive", `Nonaktif (${data.menus.filter((m) => !m.is_available).length})`],
            ["low-stock", `Stok ≤ 5 (${data.menus.filter((m) => m.stock <= 5).length})`],
          ] as Array<[MenuFilter, string]>
        ).map(([key, label]) => (
          <button
            className={`min-h-10 whitespace-nowrap rounded-full px-4 text-xs font-extrabold transition ${
              filter === key
                ? "bg-espresso text-white"
                : "border border-espresso/12 bg-white text-ink-secondary hover:border-espresso/30"
            }`}
            key={key}
            onClick={() => setFilter(key)}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>

      {filteredMenus.length === 0 ? (
        <EmptyState
          actionLabel="Tambah menu baru"
          description="Belum ada menu pada filter ini. Tambahkan menu baru agar tampil di katalog mahasiswa."
          icon="store"
          onAction={() => {
            setEditingMenu(null);
            setFormOpen(true);
          }}
          title="Belum ada menu di daftar ini"
        />
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredMenus.map((item) => (
            <TenantMenuCard
              item={item}
              key={item.id}
              onDelete={() => setDeletingMenu(item)}
              onEdit={() => {
                setEditingMenu(item);
                setFormOpen(true);
              }}
              onEditStock={() => setStockMenu(item)}
              onToggleAvailable={() =>
                updateMenu.mutate({
                  menuId: item.id,
                  payload: { is_available: !item.is_available },
                })
              }
              toggling={updateMenu.isPending}
            />
          ))}
        </div>
      )}

      <MenuFormDialog
        categories={data.categories}
        editingMenu={editingMenu}
        onClose={() => {
          setFormOpen(false);
          setEditingMenu(null);
        }}
        onSubmit={(payload) => {
          if (editingMenu) {
            updateMenu.mutate(
              { menuId: editingMenu.id, payload },
              {
                onSuccess: () => {
                  setFormOpen(false);
                  setEditingMenu(null);
                },
              },
            );
          } else {
            createMenu.mutate(payload, {
              onSuccess: () => setFormOpen(false),
            });
          }
        }}
        open={formOpen}
        submitting={createMenu.isPending || updateMenu.isPending}
        tenantName={data.tenant.name}
      />

      <StockEditorSheet
        menu={stockMenu}
        onClose={() => setStockMenu(null)}
        onSave={(nextStock) => {
          if (!stockMenu) return;
          updateStock.mutate(
            { menuId: stockMenu.id, stock: nextStock },
            { onSuccess: () => setStockMenu(null) },
          );
        }}
        saving={updateStock.isPending}
      />

      <DeleteMenuDialog
        deleting={deleteMenu.isPending}
        menu={deletingMenu}
        onClose={() => setDeletingMenu(null)}
        onConfirm={() => {
          if (!deletingMenu) return;
          deleteMenu.mutate(deletingMenu.id, {
            onSuccess: () => setDeletingMenu(null),
          });
        }}
      />
    </main>
  );
}
