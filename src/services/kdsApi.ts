import { apiRequest } from "@/services/apiClient";
import type { KdsOrdersData, TenantOrder, TenantOrderStatus } from "@/shared/types/api";

export const kdsApi = {
  listOrders(): Promise<KdsOrdersData> {
    return apiRequest<KdsOrdersData>("/tenant/orders");
  },

  updateOrderStatus(
    tenantOrderId: number,
    status: Extract<TenantOrderStatus, "cooking" | "ready" | "picked_up">,
  ): Promise<TenantOrder> {
    return apiRequest<TenantOrder>(`/tenant/orders/${tenantOrderId}/status`, {
      method: "PATCH",
      body: { status },
    });
  },

  verifyPickup(tenantOrderId: number, pickupCode: string): Promise<TenantOrder> {
    return apiRequest<TenantOrder>(`/tenant/orders/${tenantOrderId}/verify-pickup`, {
      method: "POST",
      body: { pickup_code: pickupCode },
    });
  },

  cancelOrder(tenantOrderId: number, reason: string): Promise<TenantOrder> {
    return apiRequest<TenantOrder>(`/tenant/orders/${tenantOrderId}/cancel`, {
      method: "POST",
      body: { reason },
    });
  },
};
