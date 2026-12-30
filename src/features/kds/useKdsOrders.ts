import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuthStore } from "@/features/auth/authStore";
import { financeKeys } from "@/features/finance/financeKeys";
import { playKdsChime } from "@/features/kds/kdsAudio";
import { kdsKeys } from "@/features/kds/kdsKeys";
import { useKdsPrefsStore } from "@/features/kds/kdsPrefsStore";
import { tenantKeys } from "@/features/tenant-menu/tenantKeys";
import { ApiError } from "@/services/apiClient";
import { getEchoClient, useRealtimeConnected } from "@/services/echoClient";
import { kdsApi } from "@/services/kdsApi";
import { useToastStore } from "@/shared/components/toastStore";
import type {
  TenantOrderCreatedEvent,
  TenantOrderStatus,
} from "@/shared/types/api";

export function useKdsOrders() {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.token);
  const soundEnabled = useKdsPrefsStore((state) => state.soundEnabled);
  const pushToast = useToastStore((state) => state.push);
  const isRealtimeConnected = useRealtimeConnected();

  const tenantId = user?.tenant?.id;
  const seenOrderIdsRef = useRef<Set<number> | null>(null);
  const [highlightedIds, setHighlightedIds] = useState<number[]>([]);

  const markHighlighted = useCallback((orderId: number) => {
    setHighlightedIds((prev) => (prev.includes(orderId) ? prev : [...prev, orderId]));
    window.setTimeout(() => {
      setHighlightedIds((prev) => prev.filter((id) => id !== orderId));
    }, 9_000);
  }, []);

  const announceNewOrder = useCallback(
    (orderId: number, pickupCode: string) => {
      markHighlighted(orderId);
      if (soundEnabled) {
        playKdsChime();
      }
      pushToast(`Pesanan baru masuk di KDS! Kode ambil: ${pickupCode}`, "success");
    },
    [markHighlighted, soundEnabled, pushToast],
  );

  const query = useQuery({
    queryKey: kdsKeys.orders(),
    queryFn: () => kdsApi.listOrders(),
    enabled: user?.role === "tenant_owner",
    staleTime: 3_000,
    refetchInterval: isRealtimeConnected ? 20_000 : 4_000,
  });

  // Deteksi order baru saat polling fallback (atau refresh awal setelah mount)
  useEffect(() => {
    const activeOrders = query.data?.active_orders;
    if (!activeOrders) return;

    if (seenOrderIdsRef.current === null) {
      seenOrderIdsRef.current = new Set(activeOrders.map((order) => order.id));
      return;
    }

    const newlyArrived = activeOrders.filter(
      (order) => order.status === "received" && !seenOrderIdsRef.current?.has(order.id),
    );

    for (const order of activeOrders) {
      seenOrderIdsRef.current.add(order.id);
    }

    if (newlyArrived.length > 0) {
      const latest = newlyArrived[0];
      announceNewOrder(latest.id, latest.pickup_code);
    }
  }, [query.data?.active_orders, announceNewOrder]);

  // Listener real-time Laravel Reverb pada private channel tenant.{tenantId}
  useEffect(() => {
    if (!tenantId || !token) return;
    const echo = getEchoClient();
    if (!echo) return;

    const channelName = `tenant.${tenantId}`;
    const channel = echo.private(channelName);

    const handleOrderCreated = (event: TenantOrderCreatedEvent) => {
      const incoming = event.tenant_order;
      if (seenOrderIdsRef.current && !seenOrderIdsRef.current.has(incoming.id)) {
        seenOrderIdsRef.current.add(incoming.id);
        announceNewOrder(incoming.id, incoming.pickup_code);
      }
      void queryClient.invalidateQueries({ queryKey: kdsKeys.all });
    };

    const handleStatusUpdated = () => {
      void queryClient.invalidateQueries({ queryKey: kdsKeys.all });
      void queryClient.invalidateQueries({ queryKey: financeKeys.all });
    };

    channel.listen(".tenant.order.created", handleOrderCreated);
    channel.listen(".tenant.order.status.updated", handleStatusUpdated);
    channel.listen(".tenant.order.cancelled", handleStatusUpdated);
    channel.listen(".refund.status.updated", handleStatusUpdated);

    return () => {
      channel.stopListening(".tenant.order.created");
      channel.stopListening(".tenant.order.status.updated");
      channel.stopListening(".tenant.order.cancelled");
      channel.stopListening(".refund.status.updated");
      echo.leave(channelName);
    };
  }, [tenantId, token, queryClient, announceNewOrder]);

  return {
    ...query,
    isRealtimeConnected,
    highlightedIds,
  };
}

export function useUpdateKdsOrderStatus() {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((state) => state.push);

  return useMutation({
    mutationFn: ({
      tenantOrderId,
      status,
    }: {
      tenantOrderId: number;
      status: Extract<TenantOrderStatus, "cooking" | "ready" | "picked_up">;
    }) => kdsApi.updateOrderStatus(tenantOrderId, status),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: kdsKeys.all });
      pushToast(
        `Pesanan ${updated.pickup_code} diperbarui menjadi ${updated.status_label}.`,
        "success",
      );
    },
    onError: (err) => {
      pushToast(
        err instanceof ApiError ? err.message : "Gagal memperbarui status pesanan dapur.",
        "error",
      );
    },
  });
}

export function useVerifyKdsPickup() {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((state) => state.push);

  return useMutation({
    mutationFn: ({
      tenantOrderId,
      pickupCode,
    }: {
      tenantOrderId: number;
      pickupCode: string;
    }) => kdsApi.verifyPickup(tenantOrderId, pickupCode),
    onSuccess: (verified) => {
      void queryClient.invalidateQueries({ queryKey: kdsKeys.all });
      pushToast(
        `Kode ${verified.pickup_code} terverifikasi! Pesanan ditandai sudah diambil.`,
        "success",
      );
    },
  });
}

export function useCancelKdsOrder() {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((state) => state.push);

  return useMutation({
    mutationFn: ({ tenantOrderId, reason }: { tenantOrderId: number; reason: string }) =>
      kdsApi.cancelOrder(tenantOrderId, reason),
    onSuccess: (cancelled) => {
      void queryClient.invalidateQueries({ queryKey: kdsKeys.all });
      void queryClient.invalidateQueries({ queryKey: tenantKeys.all });
      void queryClient.invalidateQueries({ queryKey: financeKeys.all });
      pushToast(
        `Pesanan ${cancelled.pickup_code} dibatalkan. Stok telah dikembalikan & refund dicatat.`,
        "info",
      );
    },
    onError: (err) => {
      pushToast(
        err instanceof ApiError ? err.message : "Gagal membatalkan pesanan di KDS.",
        "error",
      );
    },
  });
}
