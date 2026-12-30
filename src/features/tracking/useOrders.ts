import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useAuthStore } from "@/features/auth/authStore";
import { catalogKeys } from "@/features/catalog/catalogKeys";
import { orderKeys } from "@/features/tracking/orderKeys";
import { ApiError } from "@/services/apiClient";
import { getEchoClient, useRealtimeConnected } from "@/services/echoClient";
import { orderApi } from "@/services/orderApi";
import { useToastStore } from "@/shared/components/toastStore";
import type {
  OrderPaymentConfirmedEvent,
  RefundStatusUpdatedEvent,
  TenantOrderCancelledEvent,
  TenantOrderStatusUpdatedEvent,
} from "@/shared/types/api";
import { isActiveOrder } from "@/shared/utils/order";

export function useStudentOrders() {
  const user = useAuthStore((state) => state.user);
  const isStudent = user?.role === "student";
  const isRealtimeConnected = useRealtimeConnected();

  return useQuery({
    queryKey: orderKeys.list(),
    queryFn: () => orderApi.listOrders(),
    enabled: isStudent,
    staleTime: 5_000,
    refetchInterval: (query) => {
      const orders = query.state.data ?? [];
      const hasActive = orders.some(isActiveOrder);
      if (!hasActive) return false;
      return isRealtimeConnected ? 20_000 : 5_000;
    },
  });
}

export function useOrderDetail(orderCode: string | undefined) {
  const user = useAuthStore((state) => state.user);
  const isRealtimeConnected = useRealtimeConnected();

  return useQuery({
    queryKey: orderKeys.detail(orderCode ?? ""),
    queryFn: () => orderApi.getOrder(orderCode ?? ""),
    enabled: Boolean(user && orderCode),
    staleTime: 3_000,
    refetchInterval: (query) => {
      const order = query.state.data;
      if (!order || !isActiveOrder(order)) return false;
      if (order.payment_status === "pending") {
        return isRealtimeConnected ? 10_000 : 3_000;
      }
      return isRealtimeConnected ? 20_000 : 4_000;
    },
  });
}

export function useOrderRealtime(
  orderId: number | undefined,
  orderCode: string | undefined,
  callbacks?: {
    onPaymentConfirmed?: (event: OrderPaymentConfirmedEvent) => void;
    onStatusUpdated?: (event: TenantOrderStatusUpdatedEvent) => void;
    onOrderCancelled?: (event: TenantOrderCancelledEvent) => void;
    onRefundUpdated?: (event: RefundStatusUpdatedEvent) => void;
  },
): void {
  const queryClient = useQueryClient();
  const token = useAuthStore((state) => state.token);

  useEffect(() => {
    if (!orderId || !orderCode || !token) return;
    const echo = getEchoClient();
    if (!echo) return;

    const channelName = `order.${orderId}`;
    const channel = echo.private(channelName);

    const handlePayment = (event: OrderPaymentConfirmedEvent) => {
      void queryClient.invalidateQueries({ queryKey: orderKeys.detail(orderCode) });
      void queryClient.invalidateQueries({ queryKey: orderKeys.list() });
      callbacks?.onPaymentConfirmed?.(event);
    };

    const handleStatus = (event: TenantOrderStatusUpdatedEvent) => {
      void queryClient.invalidateQueries({ queryKey: orderKeys.detail(orderCode) });
      void queryClient.invalidateQueries({ queryKey: orderKeys.list() });
      callbacks?.onStatusUpdated?.(event);
    };

    const handleCancelled = (event: TenantOrderCancelledEvent) => {
      void queryClient.invalidateQueries({ queryKey: orderKeys.detail(orderCode) });
      void queryClient.invalidateQueries({ queryKey: orderKeys.list() });
      void queryClient.invalidateQueries({ queryKey: catalogKeys.all });
      callbacks?.onOrderCancelled?.(event);
    };

    const handleRefund = (event: RefundStatusUpdatedEvent) => {
      void queryClient.invalidateQueries({ queryKey: orderKeys.detail(orderCode) });
      void queryClient.invalidateQueries({ queryKey: orderKeys.list() });
      callbacks?.onRefundUpdated?.(event);
    };

    channel.listen(".order.payment.confirmed", handlePayment);
    channel.listen(".tenant.order.status.updated", handleStatus);
    channel.listen(".tenant.order.cancelled", handleCancelled);
    channel.listen(".refund.status.updated", handleRefund);

    return () => {
      channel.stopListening(".order.payment.confirmed");
      channel.stopListening(".tenant.order.status.updated");
      channel.stopListening(".tenant.order.cancelled");
      channel.stopListening(".refund.status.updated");
      echo.leave(channelName);
    };
  }, [orderId, orderCode, token, queryClient, callbacks]);
}

export function useRequestSubOrderRefund(orderCode?: string) {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((state) => state.push);

  return useMutation({
    mutationFn: ({ tenantOrderId, reason }: { tenantOrderId: number; reason: string }) =>
      orderApi.requestSubOrderRefund(tenantOrderId, reason),
    onSuccess: () => {
      if (orderCode) {
        void queryClient.invalidateQueries({ queryKey: orderKeys.detail(orderCode) });
      }
      void queryClient.invalidateQueries({ queryKey: orderKeys.list() });
      pushToast("Pengajuan pembatalan berhasil dikirim ke pengelola kantin.", "success");
    },
    onError: (err) => {
      pushToast(
        err instanceof ApiError ? err.message : "Gagal mengajukan pembatalan pesanan.",
        "error",
      );
    },
  });
}
