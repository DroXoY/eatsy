import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { adminKeys } from "@/features/admin/adminKeys";
import { useAuthStore } from "@/features/auth/authStore";
import { catalogKeys } from "@/features/catalog/catalogKeys";
import {
  adminApi,
  type CreateAdminTenantPayload,
  type CreateSettlementPayload,
  type UpdateAdminTenantPayload,
  type UpdateSettlementPayload,
} from "@/services/adminApi";
import { ApiError } from "@/services/apiClient";
import { getEchoClient, useRealtimeConnected } from "@/services/echoClient";
import { useToastStore } from "@/shared/components/toastStore";
import type { AdminOrderActivityEvent, RefundStatus } from "@/shared/types/api";

export function useAdminOverview() {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.token);
  const isRealtimeConnected = useRealtimeConnected();

  const query = useQuery({
    queryKey: adminKeys.overview(),
    queryFn: () => adminApi.getOverview(),
    enabled: user?.role === "admin",
    staleTime: 5_000,
    refetchInterval: isRealtimeConnected ? 20_000 : 6_000,
  });

  // Real-time monitoring via private channel admin.monitoring
  useEffect(() => {
    if (user?.role !== "admin" || !token) return;
    const echo = getEchoClient();
    if (!echo) return;

    const channelName = "admin.monitoring";
    const channel = echo.private(channelName);

    const handleActivity = (_event: AdminOrderActivityEvent) => {
      void queryClient.invalidateQueries({ queryKey: adminKeys.overview() });
      void queryClient.invalidateQueries({ queryKey: adminKeys.all });
    };

    channel.listen(".order.activity.logged", handleActivity);
    channel.listen(".refund.status.updated", handleActivity);

    return () => {
      channel.stopListening(".order.activity.logged");
      channel.stopListening(".refund.status.updated");
      echo.leave(channelName);
    };
  }, [user?.role, token, queryClient]);

  return {
    ...query,
    isRealtimeConnected,
  };
}

export function useAdminTenants(params?: { search?: string; is_active?: boolean | null }) {
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: adminKeys.tenants(params),
    queryFn: () => adminApi.listTenants(params),
    enabled: user?.role === "admin",
    staleTime: 5_000,
  });
}

export function useCreateAdminTenant() {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((state) => state.push);

  return useMutation({
    mutationFn: (payload: CreateAdminTenantPayload) => adminApi.createTenant(payload),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: adminKeys.all });
      void queryClient.invalidateQueries({ queryKey: catalogKeys.all });
      pushToast(`Stan ${created.name} & akun pemilik berhasil didaftarkan.`, "success");
    },
    onError: (err) => {
      pushToast(
        err instanceof ApiError ? err.message : "Gagal mendaftarkan stan tenant baru.",
        "error",
      );
    },
  });
}

export function useUpdateAdminTenant() {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((state) => state.push);

  return useMutation({
    mutationFn: ({
      tenantId,
      payload,
    }: {
      tenantId: number;
      payload: UpdateAdminTenantPayload;
    }) => adminApi.updateTenant(tenantId, payload),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: adminKeys.all });
      void queryClient.invalidateQueries({ queryKey: catalogKeys.all });
      pushToast(`Profil stan ${updated.name} berhasil diperbarui.`, "success");
    },
    onError: (err) => {
      pushToast(
        err instanceof ApiError ? err.message : "Gagal memperbarui profil stan tenant.",
        "error",
      );
    },
  });
}

export function useAdminSettlements(params?: { tenant_id?: number | null; status?: string }) {
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: adminKeys.settlements(params),
    queryFn: () => adminApi.listSettlements(params),
    enabled: user?.role === "admin",
    staleTime: 5_000,
  });
}

export function useCreateAdminSettlement() {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((state) => state.push);

  return useMutation({
    mutationFn: (payload: CreateSettlementPayload) => adminApi.createSettlement(payload),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: adminKeys.all });
      pushToast(`Pencairan dana ${created.settlement_code} berhasil dibuat.`, "success");
    },
    onError: (err) => {
      pushToast(
        err instanceof ApiError ? err.message : "Gagal membuat pencairan dana baru.",
        "error",
      );
    },
  });
}

export function useUpdateAdminSettlement() {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((state) => state.push);

  return useMutation({
    mutationFn: ({
      settlementId,
      payload,
    }: {
      settlementId: number;
      payload: UpdateSettlementPayload;
    }) => adminApi.updateSettlement(settlementId, payload),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: adminKeys.all });
      pushToast(
        `Settlement ${updated.settlement_code} diperbarui menjadi ${updated.status_label}.`,
        "success",
      );
    },
    onError: (err) => {
      pushToast(
        err instanceof ApiError ? err.message : "Gagal memperbarui status settlement.",
        "error",
      );
    },
  });
}

export function useAdminRefunds(params?: { status?: string }) {
  const user = useAuthStore((state) => state.user);
  const isRealtimeConnected = useRealtimeConnected();

  return useQuery({
    queryKey: adminKeys.refunds(params),
    queryFn: () => adminApi.listRefunds(params),
    enabled: user?.role === "admin",
    staleTime: 5_000,
    refetchInterval: isRealtimeConnected ? 20_000 : 6_000,
  });
}

export function useUpdateAdminRefund() {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((state) => state.push);

  return useMutation({
    mutationFn: ({
      refundId,
      status,
    }: {
      refundId: number;
      status: Extract<RefundStatus, "approved" | "rejected" | "processed">;
    }) => adminApi.updateRefund(refundId, status),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: adminKeys.all });
      void queryClient.invalidateQueries({ queryKey: catalogKeys.all });
      pushToast(`Status refund diperbarui menjadi ${updated.status_label}.`, "success");
    },
    onError: (err) => {
      pushToast(
        err instanceof ApiError ? err.message : "Gagal memperbarui status refund.",
        "error",
      );
    },
  });
}
