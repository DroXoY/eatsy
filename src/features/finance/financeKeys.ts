export const financeKeys = {
  all: ["tenant-finance"] as const,
  summary: (params?: { date_from?: string; date_to?: string }) =>
    [...financeKeys.all, "summary", params ?? {}] as const,
  settlements: () => [...financeKeys.all, "settlements"] as const,
};
