import { apiRequest } from "@/services/apiClient";
import type {
  OrderDetail,
  OrderType,
  PaymentStatus,
  PickupMode,
  RefundInfo,
} from "@/shared/types/api";

export interface CheckoutPayload {
  order_type: OrderType;
  table_number?: string | null;
  pickup_mode: PickupMode;
  scheduled_pickup_at?: string | null;
  items: Array<{
    menu_id: number;
    quantity: number;
    notes?: string | null;
  }>;
}

export const orderApi = {
  checkout(payload: CheckoutPayload, idempotencyKey: string): Promise<OrderDetail> {
    return apiRequest<OrderDetail>("/checkout", {
      method: "POST",
      body: payload,
      headers: {
        "Idempotency-Key": idempotencyKey,
      },
    });
  },

  listOrders(): Promise<OrderDetail[]> {
    return apiRequest<OrderDetail[]>("/orders");
  },

  getOrder(orderCode: string): Promise<OrderDetail> {
    return apiRequest<OrderDetail>(`/orders/${encodeURIComponent(orderCode)}`);
  },

  simulatePayment(
    paymentId: number,
    outcome: Extract<PaymentStatus, "paid" | "failed" | "expired">,
  ): Promise<{ processed: boolean; order: OrderDetail }> {
    return apiRequest<{ processed: boolean; order: OrderDetail }>(
      `/payments/${paymentId}/simulate`,
      {
        method: "POST",
        body: { outcome },
      },
    );
  },

  requestSubOrderRefund(tenantOrderId: number, reason: string): Promise<RefundInfo> {
    return apiRequest<RefundInfo>(`/orders/sub/${tenantOrderId}/refund-request`, {
      method: "POST",
      body: { reason },
    });
  },
};
