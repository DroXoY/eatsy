import { apiRequest } from "@/services/apiClient";
import type {
  SettlementRecord,
  TenantFinanceSummaryData,
  TenantSettlementsData,
} from "@/shared/types/api";

export interface RequestTenantSettlementPayload {
  period_start?: string;
  period_end?: string;
  net_payout_amount?: number | null;
}

export const financeApi = {
  getTenantSummary(params?: {
    date_from?: string;
    date_to?: string;
  }): Promise<TenantFinanceSummaryData> {
    return apiRequest<TenantFinanceSummaryData>("/tenant/finance/summary", {
      query: params
        ? {
            date_from: params.date_from,
            date_to: params.date_to,
          }
        : undefined,
    });
  },

  listTenantSettlements(): Promise<TenantSettlementsData> {
    return apiRequest<TenantSettlementsData>("/tenant/finance/settlements");
  },

  requestTenantSettlement(payload: RequestTenantSettlementPayload): Promise<SettlementRecord> {
    return apiRequest<SettlementRecord>("/tenant/finance/settlements", {
      method: "POST",
      body: payload,
    });
  },
};
