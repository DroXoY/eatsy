import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { MenuItem, OrderType, PickupMode } from "@/shared/types/api";
import { clampQuantityToStock } from "@/shared/utils/cart";

interface CartState {
  items: Record<number, number>;
  orderType: OrderType;
  tableNumber: string | null;
  pickupMode: PickupMode;
  scheduledPickupAt: string | null;
  updateItem: (menuId: number, delta: number, availableStock: number) => void;
  setItemQuantity: (menuId: number, quantity: number, availableStock: number) => void;
  removeItem: (menuId: number) => void;
  syncWithMenus: (menus: MenuItem[]) => boolean;
  setOrderContext: (orderType: OrderType, tableNumber?: string | null) => void;
  setPickupSchedule: (pickupMode: PickupMode, scheduledPickupAt: string | null) => void;
  clearCart: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: {},
      orderType: "self_order",
      tableNumber: null,
      pickupMode: "asap",
      scheduledPickupAt: null,

      updateItem: (menuId, delta, availableStock) =>
        set((state) => {
          const currentQty = state.items[menuId] ?? 0;
          const nextQty = clampQuantityToStock(currentQty, delta, availableStock);
          const nextItems = { ...state.items };
          if (nextQty <= 0) {
            delete nextItems[menuId];
          } else {
            nextItems[menuId] = nextQty;
          }
          return { items: nextItems };
        }),

      setItemQuantity: (menuId, quantity, availableStock) =>
        set((state) => {
          const nextQty = clampQuantityToStock(0, quantity, availableStock);
          const nextItems = { ...state.items };
          if (nextQty <= 0) {
            delete nextItems[menuId];
          } else {
            nextItems[menuId] = nextQty;
          }
          return { items: nextItems };
        }),

      removeItem: (menuId) =>
        set((state) => {
          if (!(menuId in state.items)) return state;
          const nextItems = { ...state.items };
          delete nextItems[menuId];
          return { items: nextItems };
        }),

      syncWithMenus: (menus) => {
        const current = get().items;
        const entries = Object.entries(current);
        if (entries.length === 0) return false;

        const menuMap = new Map(menus.map((menu) => [menu.id, menu]));
        let changed = false;
        const nextItems: Record<number, number> = {};

        for (const [rawId, qty] of entries) {
          const id = Number(rawId);
          const menu = menuMap.get(id);
          if (!menu || !menu.is_available || menu.stock <= 0) {
            changed = true;
            continue;
          }
          const clamped = Math.min(qty, menu.stock);
          if (clamped !== qty) {
            changed = true;
          }
          if (clamped > 0) {
            nextItems[id] = clamped;
          }
        }

        if (changed) {
          set({ items: nextItems });
        }
        return changed;
      },

      setOrderContext: (orderType, tableNumber = null) =>
        set((state) => {
          const switchingToPreOrder = orderType === "pre_order" && state.orderType !== "pre_order";
          const switchingToSelfOrder =
            orderType === "self_order" && state.orderType !== "self_order";

          return {
            orderType,
            tableNumber: orderType === "self_order" ? (tableNumber ?? state.tableNumber) : null,
            pickupMode: switchingToPreOrder
              ? "scheduled"
              : switchingToSelfOrder
                ? "asap"
                : state.pickupMode,
            scheduledPickupAt: switchingToSelfOrder ? null : state.scheduledPickupAt,
          };
        }),

      setPickupSchedule: (pickupMode, scheduledPickupAt) =>
        set({
          pickupMode,
          scheduledPickupAt: pickupMode === "scheduled" ? scheduledPickupAt : null,
        }),

      clearCart: () => set({ items: {}, scheduledPickupAt: null }),
    }),
    {
      name: "eatsy-cart-v1",
      partialize: (state) => ({
        items: state.items,
        orderType: state.orderType,
        tableNumber: state.tableNumber,
        pickupMode: state.pickupMode,
        scheduledPickupAt: state.scheduledPickupAt,
      }),
    },
  ),
);
