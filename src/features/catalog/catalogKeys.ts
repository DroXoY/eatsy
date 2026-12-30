import type { CatalogQueryParams } from "@/services/catalogApi";

export const catalogKeys = {
  all: ["catalog"] as const,
  list: (params?: CatalogQueryParams) => [...catalogKeys.all, "list", params ?? {}] as const,
  estimate: (items: Array<{ menu_id: number; quantity: number }>) =>
    [...catalogKeys.all, "estimate", items] as const,
};
