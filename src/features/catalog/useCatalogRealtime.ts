import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { catalogKeys } from "@/features/catalog/catalogKeys";
import { getEchoClient, useRealtimeConnected } from "@/services/echoClient";
import type { CatalogResponseData, MenuStockUpdatedEvent } from "@/shared/types/api";

/**
 * Listener real-time PBI-06 pada channel publik `catalog`.
 * Memperbarui stok & status stan di cache TanStack Query secara instan tanpa reload halaman.
 */
export function useCatalogRealtime(): { isRealtimeConnected: boolean } {
  const queryClient = useQueryClient();
  const isRealtimeConnected = useRealtimeConnected();

  useEffect(() => {
    const echo = getEchoClient();
    if (!echo) return;

    const channel = echo.channel("catalog");
    const handleStockUpdate = (payload: MenuStockUpdatedEvent) => {
      if (
        payload.reason === "menu_created" ||
        payload.reason === "menu_updated" ||
        payload.reason === "menu_deleted"
      ) {
        void queryClient.invalidateQueries({ queryKey: catalogKeys.all });
        return;
      }

      queryClient.setQueriesData<CatalogResponseData>(
        { queryKey: catalogKeys.all },
        (previous) => {
          if (!previous) return previous;

          const updatedTenants = previous.tenants.map((tenant) =>
            tenant.id === payload.tenant_id
              ? { ...tenant, is_open: payload.tenant_is_open }
              : tenant,
          );

          const updatedMenus = previous.menus
            .map((menu) => {
              if (payload.menu_id !== null && menu.id === payload.menu_id) {
                return {
                  ...menu,
                  stock: payload.stock ?? menu.stock,
                  is_available: payload.is_available ?? menu.is_available,
                  tenant: {
                    ...menu.tenant,
                    is_open: payload.tenant_is_open,
                  },
                };
              }
              if (menu.tenant_id === payload.tenant_id) {
                return {
                  ...menu,
                  tenant: {
                    ...menu.tenant,
                    is_open: payload.tenant_is_open,
                  },
                };
              }
              return menu;
            })
            .filter((menu) => menu.is_available);

          return {
            ...previous,
            tenants: updatedTenants,
            menus: updatedMenus,
          };
        },
      );
    };

    channel.listen(".menu.stock.updated", handleStockUpdate);

    return () => {
      channel.stopListening(".menu.stock.updated");
    };
  }, [queryClient]);

  return { isRealtimeConnected };
}
