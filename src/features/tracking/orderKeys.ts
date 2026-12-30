export const orderKeys = {
  all: ["orders"] as const,
  list: () => [...orderKeys.all, "list"] as const,
  detail: (orderCode: string) => [...orderKeys.all, "detail", orderCode] as const,
};
