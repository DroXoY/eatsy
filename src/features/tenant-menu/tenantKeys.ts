export const tenantKeys = {
  all: ["tenant"] as const,
  menus: () => [...tenantKeys.all, "menus"] as const,
  stockMovements: (menuId: number) => [...tenantKeys.all, "stock-movements", menuId] as const,
};
