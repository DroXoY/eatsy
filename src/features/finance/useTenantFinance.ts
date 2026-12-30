import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/features/auth/authStore";
import { financeKeys } from "@/features/finance/financeKeys";
import { ApiError } from "@/services/apiClient";
import { financeApi, type RequestTenantSettlementPayload } from "@/services/financeApi";
import { useToastStore } from "@/shared/components/toastStore";

export function useTenantFinanceSummary(
  params?: { date_from?: string; date_to?: string },
  options?: { enabled?: boolean },
) {
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: financeKeys.summary(params),
    queryFn: () => financeApi.getTenantSummary(params),
    enabled: user?.role === "tenant_owner" && (options?.enabled ?? true),
    staleTime: 10_000,
  });
}

export function useTenantSettlements() {
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: financeKeys.settlements(),
    queryFn: () => financeApi.listTenantSettlements(),
    enabled: user?.role === "tenant_owner",
    staleTime: 10_000,
  });
}

export function useRequestTenantSettlement() {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((state) => state.push);

  return useMutation({
    mutationFn: (payload: RequestTenantSettlementPayload) =>
      financeApi.requestTenantSettlement(payload),
    onSuccess: (settlement) => {
      void queryClient.invalidateQueries({ queryKey: financeKeys.all });
      pushToast(
        `Pengajuan pencairan ${settlement.settlement_code} berhasil dikirim ke pengelola kantin.`,
        "success",
      );
    },
    onError: (err) => {
      pushToast(
        err instanceof ApiError ? err.message : "Gagal mengirim pengajuan pencairan dana.",
        "error",
      );
    },
  });
}
