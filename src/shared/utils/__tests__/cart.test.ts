import { describe, expect, it } from "vitest";
import type { MenuItem } from "@/shared/types/api";
import {
  calculateLocalCartSummary,
  clampQuantityToStock,
  groupCartByTenant,
} from "@/shared/utils/cart";
import { formatPrepTime, formatRupiah, formatStockLabel } from "@/shared/utils/format";

const sampleMenus: MenuItem[] = [
  {
    id: 1,
    tenant_id: 1,
    category_id: 1,
    name: "Ayam Geprek Sambal Bawang",
    description: null,
    price: 18000,
    stock: 8,
    unit: "porsi",
    prep_time_minutes: 12,
    tag: "Terlaris",
    image_url: "/assets/ayam-geprek.webp",
    is_available: true,
    tenant: {
      id: 1,
      name: "Dapur Bu Rini",
      slug: "dapur-bu-rini",
      initials: "BR",
      badge_color: "#ffede6",
      is_open: true,
    },
    category: { id: 1, name: "Makanan berat", slug: "makanan-berat" },
  },
  {
    id: 2,
    tenant_id: 1,
    category_id: 1,
    name: "Chicken Salted Egg Rice",
    description: null,
    price: 22000,
    stock: 3,
    unit: "porsi",
    prep_time_minutes: 15,
    tag: "Menu baru",
    image_url: "/assets/salted-egg.webp",
    is_available: true,
    tenant: {
      id: 1,
      name: "Dapur Bu Rini",
      slug: "dapur-bu-rini",
      initials: "BR",
      badge_color: "#ffede6",
      is_open: true,
    },
    category: { id: 1, name: "Makanan berat", slug: "makanan-berat" },
  },
  {
    id: 5,
    tenant_id: 3,
    category_id: 2,
    name: "Es Teh Lemon",
    description: null,
    price: 5000,
    stock: 10,
    unit: "gelas",
    prep_time_minutes: 3,
    tag: "Minuman",
    image_url: "/assets/es-teh-lemon.webp",
    is_available: true,
    tenant: {
      id: 3,
      name: "Seger Bar",
      slug: "seger-bar",
      initials: "SB",
      badge_color: "#e8f3d2",
      is_open: true,
    },
    category: { id: 2, name: "Minuman", slug: "minuman" },
  },
  {
    id: 6,
    tenant_id: 3,
    category_id: 2,
    name: "Es Cokelat Habis",
    description: null,
    price: 9000,
    stock: 0,
    unit: "gelas",
    prep_time_minutes: 3,
    tag: null,
    image_url: "/assets/es-cokelat.webp",
    is_available: true,
    tenant: {
      id: 3,
      name: "Seger Bar",
      slug: "seger-bar",
      initials: "SB",
      badge_color: "#e8f3d2",
      is_open: true,
    },
    category: { id: 2, name: "Minuman", slug: "minuman" },
  },
];

describe("cart utils", () => {
  it("groups multi-tenant items and computes per-tenant subtotals accurately", () => {
    const groups = groupCartByTenant({ 1: 2, 2: 1, 5: 3 }, sampleMenus);
    expect(groups).toHaveLength(2);

    const buRini = groups[0];
    expect(buRini.tenantName).toBe("Dapur Bu Rini");
    expect(buRini.itemCount).toBe(3);
    expect(buRini.subtotal).toBe(18000 * 2 + 22000);
    expect(buRini.estimatedPrepMinutes).toBe(15);

    const segerBar = groups[1];
    expect(segerBar.tenantName).toBe("Seger Bar");
    expect(segerBar.itemCount).toBe(3);
    expect(segerBar.subtotal).toBe(5000 * 3);
  });

  it("caps quantities at available stock and omits out-of-stock menus", () => {
    const summary = calculateLocalCartSummary({ 2: 99, 6: 2 }, sampleMenus);
    expect(summary.tenantCount).toBe(1);
    expect(summary.itemCount).toBe(3);
    expect(summary.subtotal).toBe(22000 * 3);
    expect(summary.serviceFee).toBe(1000);
    expect(summary.total).toBe(22000 * 3 + 1000);
  });

  it("returns zero service fee when cart is empty", () => {
    const summary = calculateLocalCartSummary({}, sampleMenus);
    expect(summary.itemCount).toBe(0);
    expect(summary.serviceFee).toBe(0);
    expect(summary.total).toBe(0);
  });

  it("clamps quantity updates safely between 0 and max stock", () => {
    expect(clampQuantityToStock(0, -1, 5)).toBe(0);
    expect(clampQuantityToStock(4, 3, 5)).toBe(5);
    expect(clampQuantityToStock(2, 1, 0)).toBe(0);
  });
});

describe("format utils", () => {
  it("formats IDR prices, prep time, and stock labels", () => {
    expect(formatRupiah(18000)).toBe("Rp18.000");
    expect(formatPrepTime(12)).toBe("12–15 mnt");
    expect(formatStockLabel(0, "porsi")).toBe("Stok habis");
    expect(formatStockLabel(4, "porsi")).toBe("Hampir habis · sisa 4 porsi");
    expect(formatStockLabel(12, "gelas")).toBe("Sisa 12 gelas");
  });
});
