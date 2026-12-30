export const adminKeys = {
  all: ["admin"] as const,
  overview: () => [...adminKeys.all, "overview"] as const,
  tenants: (params?: { search?: string; is_active?: boolean | null }) =>
    [...adminKeys.all, "tenants", params ?? {}] as const,
  settlements: (params?: { tenant_id?: number | null; status?: string }) =>
    [...adminKeys.all, "settlements", params ?? {}] as const,
  refunds: (params?: { status?: string }) =>
    [...adminKeys.all, "refunds", params ?? {}] as const,
};
