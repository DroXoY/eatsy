import { apiRequest } from "@/services/apiClient";
import type {
  CartEstimateData,
  CatalogResponseData,
  OrderType,
  PickupMode,
} from "@/shared/types/api";

export interface CatalogQueryParams {
  search?: string;
  tenant_slug?: string;
  category_slug?: string;
}

export interface CartEstimateRequestItem {
  menu_id: number;
  quantity: number;
}

export interface CartEstimateContext {
  order_type?: OrderType;
  table_number?: string | null;
  pickup_mode?: PickupMode;
  scheduled_pickup_at?: string | null;
}

export const catalogApi = {
  getCatalog(params?: CatalogQueryParams): Promise<CatalogResponseData> {
    return apiRequest<CatalogResponseData>("/catalog", {
      query: params
        ? {
            search: params.search,
            tenant_slug: params.tenant_slug,
            category_slug: params.category_slug,
          }
        : undefined,
    });
  },

  estimateCart(
    items: CartEstimateRequestItem[],
    context?: CartEstimateContext,
  ): Promise<CartEstimateData> {
    return apiRequest<CartEstimateData>("/cart/estimate", {
      method: "POST",
      body: {
        items,
        ...(context ?? {}),
      },
    });
  },
};
