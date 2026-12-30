import { apiRequest } from "@/services/apiClient";
import type { MenuCategory, MenuItem, StockMovement, TenantSummary } from "@/shared/types/api";

export interface TenantMenusResponseData {
  tenant: TenantSummary;
  categories: MenuCategory[];
  menus: MenuItem[];
}

export interface UpsertMenuPayload {
  name: string;
  category_id: number;
  description?: string;
  price: number;
  stock?: number;
  unit: string;
  prep_time_minutes: number;
  tag?: string;
  is_available?: boolean;
  image?: File | null;
}

function buildMenuFormData(payload: Partial<UpsertMenuPayload>, methodOverride?: "PATCH"): FormData {
  const formData = new FormData();
  if (methodOverride) {
    formData.append("_method", methodOverride);
  }
  if (payload.name !== undefined) formData.append("name", payload.name);
  if (payload.category_id !== undefined) formData.append("category_id", String(payload.category_id));
  if (payload.description !== undefined) formData.append("description", payload.description);
  if (payload.price !== undefined) formData.append("price", String(payload.price));
  if (payload.stock !== undefined) formData.append("stock", String(payload.stock));
  if (payload.unit !== undefined) formData.append("unit", payload.unit);
  if (payload.prep_time_minutes !== undefined) {
    formData.append("prep_time_minutes", String(payload.prep_time_minutes));
  }
  if (payload.tag !== undefined) formData.append("tag", payload.tag);
  if (payload.is_available !== undefined) {
    formData.append("is_available", payload.is_available ? "1" : "0");
  }
  if (payload.image instanceof File) {
    formData.append("image", payload.image);
  }
  return formData;
}

export const tenantMenuApi = {
  updateStatus(isOpen: boolean): Promise<TenantSummary> {
    return apiRequest<TenantSummary>("/tenant/status", {
      method: "PATCH",
      body: { is_open: isOpen },
    });
  },

  getMenus(): Promise<TenantMenusResponseData> {
    return apiRequest<TenantMenusResponseData>("/tenant/menus");
  },

  createMenu(payload: UpsertMenuPayload): Promise<MenuItem> {
    return apiRequest<MenuItem>("/tenant/menus", {
      method: "POST",
      body: buildMenuFormData(payload),
    });
  },

  updateMenu(menuId: number, payload: Partial<UpsertMenuPayload>): Promise<MenuItem> {
    if (payload.image instanceof File) {
      return apiRequest<MenuItem>(`/tenant/menus/${menuId}`, {
        method: "POST",
        body: buildMenuFormData(payload, "PATCH"),
      });
    }
    return apiRequest<MenuItem>(`/tenant/menus/${menuId}`, {
      method: "PATCH",
      body: payload,
    });
  },

  deleteMenu(menuId: number): Promise<null> {
    return apiRequest<null>(`/tenant/menus/${menuId}`, {
      method: "DELETE",
    });
  },

  updateStock(menuId: number, stock: number): Promise<MenuItem> {
    return apiRequest<MenuItem>(`/tenant/menus/${menuId}/stock`, {
      method: "PATCH",
      body: { stock },
    });
  },

  getStockMovements(menuId: number): Promise<StockMovement[]> {
    return apiRequest<StockMovement[]>(`/tenant/menus/${menuId}/stock-movements`);
  },
};
