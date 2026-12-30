import type { MenuItem } from "@/shared/types/api";

export const SERVICE_FEE_AMOUNT = 1000;

export interface LocalCartLine {
  menu: MenuItem;
  quantity: number;
  lineTotal: number;
}

export interface LocalTenantCartGroup {
  tenantId: number;
  tenantName: string;
  tenantSlug: string;
  tenantInitials: string;
  tenantBadgeColor: string;
  tenantIsOpen: boolean;
  estimatedPrepMinutes: number;
  itemCount: number;
  subtotal: number;
  items: LocalCartLine[];
}

export interface LocalCartSummary {
  groups: LocalTenantCartGroup[];
  itemCount: number;
  tenantCount: number;
  subtotal: number;
  serviceFee: number;
  total: number;
  maxPrepMinutes: number;
}

export function clampQuantityToStock(
  currentQty: number,
  delta: number,
  availableStock: number,
): number {
  const maxStock = Math.max(0, Math.floor(availableStock));
  return Math.min(maxStock, Math.max(0, Math.floor(currentQty) + delta));
}

export function groupCartByTenant(
  cartMap: Record<number, number>,
  menus: MenuItem[],
): LocalTenantCartGroup[] {
  const menuById = new Map<number, MenuItem>(menus.map((menu) => [menu.id, menu]));
  const groupsMap = new Map<number, LocalTenantCartGroup>();

  for (const [rawId, rawQty] of Object.entries(cartMap)) {
    const menuId = Number(rawId);
    const qty = Math.floor(rawQty);
    if (qty <= 0) continue;

    const menu = menuById.get(menuId);
    if (!menu || !menu.is_available || menu.stock <= 0) continue;

    const effectiveQty = Math.min(qty, menu.stock);
    if (effectiveQty <= 0) continue;

    const lineTotal = menu.price * effectiveQty;
    const existing = groupsMap.get(menu.tenant_id);

    if (existing) {
      existing.items.push({ menu, quantity: effectiveQty, lineTotal });
      existing.itemCount += effectiveQty;
      existing.subtotal += lineTotal;
      existing.estimatedPrepMinutes = Math.max(
        existing.estimatedPrepMinutes,
        menu.prep_time_minutes,
      );
    } else {
      groupsMap.set(menu.tenant_id, {
        tenantId: menu.tenant_id,
        tenantName: menu.tenant.name,
        tenantSlug: menu.tenant.slug,
        tenantInitials: menu.tenant.initials,
        tenantBadgeColor: menu.tenant.badge_color,
        tenantIsOpen: menu.tenant.is_open,
        estimatedPrepMinutes: menu.prep_time_minutes,
        itemCount: effectiveQty,
        subtotal: lineTotal,
        items: [{ menu, quantity: effectiveQty, lineTotal }],
      });
    }
  }

  return Array.from(groupsMap.values()).sort((a, b) => a.tenantId - b.tenantId);
}

export function calculateLocalCartSummary(
  cartMap: Record<number, number>,
  menus: MenuItem[],
  serviceFeePerOrder: number = SERVICE_FEE_AMOUNT,
): LocalCartSummary {
  const groups = groupCartByTenant(cartMap, menus);
  const itemCount = groups.reduce((sum, group) => sum + group.itemCount, 0);
  const subtotal = groups.reduce((sum, group) => sum + group.subtotal, 0);
  const maxPrepMinutes = groups.reduce(
    (max, group) => Math.max(max, group.estimatedPrepMinutes),
    0,
  );
  const serviceFee = itemCount > 0 ? serviceFeePerOrder : 0;

  return {
    groups,
    itemCount,
    tenantCount: groups.length,
    subtotal,
    serviceFee,
    total: subtotal + serviceFee,
    maxPrepMinutes,
  };
}
