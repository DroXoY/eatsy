import { apiRequest } from "@/services/apiClient";
import type {
  AdminOverviewData,
  AdminSettlementsData,
  AdminTenant,
  RefundInfo,
  RefundStatus,
  SettlementRecord,
  SettlementStatus,
} from "@/shared/types/api";

export interface CreateAdminTenantPayload {
  owner_name: string;
  owner_email: string;
  owner_username?: string | null;
  owner_phone?: string | null;
  owner_password: string;
  name: string;
  specialty?: string | null;
  initials?: string | null;
  badge_color?: string | null;
  open_time: string;
  close_time: string;
  default_prep_minutes?: number;
  commission_rate_bps: number;
  is_open?: boolean;
  is_active?: boolean;
  bank_name?: string | null;
  bank_account_number?: string | null;
  bank_account_name?: string | null;
}

export interface UpdateAdminTenantPayload {
  name?: string;
  specialty?: string | null;
  initials?: string;
  badge_color?: string;
  open_time?: string;
  close_time?: string;
  default_prep_minutes?: number;
  commission_rate_bps?: number;
  is_open?: boolean;
  is_active?: boolean;
  bank_name?: string | null;
  bank_account_number?: string | null;
  bank_account_name?: string | null;
}

export interface CreateSettlementPayload {
  tenant_id: number;
  period_start: string;
  period_end: string;
  net_payout_amount?: number | null;
  proof_reference?: string | null;
}

export interface UpdateSettlementPayload {
  status: Extract<SettlementStatus, "processing" | "paid" | "failed">;
  proof_reference?: string | null;
}

export const adminApi = {
  getOverview(): Promise<AdminOverviewData> {
    return apiRequest<AdminOverviewData>("/admin/overview");
  },

  listTenants(params?: { search?: string; is_active?: boolean | null }): Promise<AdminTenant[]> {
    return apiRequest<AdminTenant[]>("/admin/tenants", {
      query: params
        ? {
            search: params.search,
            is_active:
              params.is_active === null || params.is_active === undefined
                ? undefined
                : String(params.is_active),
          }
        : undefined,
    });
  },

  createTenant(payload: CreateAdminTenantPayload): Promise<AdminTenant> {
    return apiRequest<AdminTenant>("/admin/tenants", {
      method: "POST",
      body: payload,
    });
  },

  updateTenant(tenantId: number, payload: UpdateAdminTenantPayload): Promise<AdminTenant> {
    return apiRequest<AdminTenant>(`/admin/tenants/${tenantId}`, {
      method: "PATCH",
      body: payload,
    });
  },

  listSettlements(params?: {
    tenant_id?: number | null;
    status?: string;
  }): Promise<AdminSettlementsData> {
    return apiRequest<AdminSettlementsData>("/admin/settlements", {
      query: params
        ? {
            tenant_id: params.tenant_id ? String(params.tenant_id) : undefined,
            status: params.status || undefined,
          }
        : undefined,
    });
  },

  createSettlement(payload: CreateSettlementPayload): Promise<SettlementRecord> {
    return apiRequest<SettlementRecord>("/admin/settlements", {
      method: "POST",
      body: payload,
    });
  },

  updateSettlement(
    settlementId: number,
    payload: UpdateSettlementPayload,
  ): Promise<SettlementRecord> {
    return apiRequest<SettlementRecord>(`/admin/settlements/${settlementId}`, {
      method: "PATCH",
      body: payload,
    });
  },

  listRefunds(params?: { status?: string }): Promise<RefundInfo[]> {
    return apiRequest<RefundInfo[]>("/admin/refunds", {
      query: params ? { status: params.status || undefined } : undefined,
    });
  },

  updateRefund(
    refundId: number,
    status: Extract<RefundStatus, "approved" | "rejected" | "processed">,
  ): Promise<RefundInfo> {
    return apiRequest<RefundInfo>(`/admin/refunds/${refundId}`, {
      method: "PATCH",
      body: { status },
    });
  },
};
