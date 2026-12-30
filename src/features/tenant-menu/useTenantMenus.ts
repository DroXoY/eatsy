import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/features/auth/authStore";
import { catalogKeys } from "@/features/catalog/catalogKeys";
import { kdsKeys } from "@/features/kds/kdsKeys";
import { tenantKeys } from "@/features/tenant-menu/tenantKeys";
import { tenantMenuApi, type UpsertMenuPayload } from "@/services/tenantMenuApi";
import { useToastStore } from "@/shared/components/toastStore";
import type { KdsOrdersData } from "@/shared/types/api";

export function useTenantMenus() {
  return useQuery({
    queryKey: tenantKeys.menus(),
    queryFn: () => tenantMenuApi.getMenus(),
    staleTime: 15_000,
  });
}

export function useToggleTenantStatus() {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((state) => state.push);
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);

  return useMutation({
    mutationFn: (isOpen: boolean) => tenantMenuApi.updateStatus(isOpen),
    onSuccess: (updatedTenant) => {
      if (user) {
        setUser({ ...user, tenant: updatedTenant });
      }
      queryClient.setQueryData<KdsOrdersData>(kdsKeys.orders(), (prev) =>
        prev
          ? {
              ...prev,
              tenant: {
                ...prev.tenant,
                ...updatedTenant,
              },
            }
          : prev,
      );
      void queryClient.invalidateQueries({ queryKey: kdsKeys.all });
      void queryClient.invalidateQueries({ queryKey: tenantKeys.menus() });
      void queryClient.invalidateQueries({ queryKey: catalogKeys.all });
      pushToast(
        updatedTenant.is_open ? "Stan kini berstatus BUKA." : "Stan kini berstatus TUTUP sementara.",
        "success",
      );
    },
    onError: (error: Error) => {
      pushToast(error.message || "Gagal memperbarui status stan.", "error");
    },
  });
}

export function useCreateTenantMenu() {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((state) => state.push);

  return useMutation({
    mutationFn: (payload: UpsertMenuPayload) => tenantMenuApi.createMenu(payload),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: tenantKeys.menus() });
      void queryClient.invalidateQueries({ queryKey: catalogKeys.all });
      pushToast(`Menu "${created.name}" berhasil ditambahkan.`, "success");
    },
    onError: (error: Error) => {
      pushToast(error.message || "Gagal menambahkan menu.", "error");
    },
  });
}

export function useUpdateTenantMenu() {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((state) => state.push);

  return useMutation({
    mutationFn: ({ menuId, payload }: { menuId: number; payload: Partial<UpsertMenuPayload> }) =>
      tenantMenuApi.updateMenu(menuId, payload),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: tenantKeys.menus() });
      void queryClient.invalidateQueries({ queryKey: catalogKeys.all });
      pushToast(`Perubahan pada "${updated.name}" disimpan.`, "success");
    },
    onError: (error: Error) => {
      pushToast(error.message || "Gagal memperbarui menu.", "error");
    },
  });
}

export function useUpdateTenantMenuStock() {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((state) => state.push);

  return useMutation({
    mutationFn: ({ menuId, stock }: { menuId: number; stock: number }) =>
      tenantMenuApi.updateStock(menuId, stock),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: tenantKeys.menus() });
      void queryClient.invalidateQueries({ queryKey: catalogKeys.all });
      pushToast(`Stok "${updated.name}" diperbarui menjadi ${updated.stock} ${updated.unit}.`, "success");
    },
    onError: (error: Error) => {
      pushToast(error.message || "Gagal memperbarui stok menu.", "error");
    },
  });
}

export function useDeleteTenantMenu() {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((state) => state.push);

  return useMutation({
    mutationFn: (menuId: number) => tenantMenuApi.deleteMenu(menuId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: tenantKeys.menus() });
      void queryClient.invalidateQueries({ queryKey: catalogKeys.all });
      pushToast("Menu berhasil dihapus dari katalog.", "success");
    },
    onError: (error: Error) => {
      pushToast(error.message || "Gagal menghapus menu.", "error");
    },
  });
}
