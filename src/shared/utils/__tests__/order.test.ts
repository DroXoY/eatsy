import { describe, expect, it } from "vitest";
import type { OrderDetail } from "@/shared/types/api";
import { formatRupiah } from "@/shared/utils/format";
import {
  formatCountdown,
  formatDynamicEtaLabel,
  getNextKdsAction,
  getOrderProgressStep,
  getRemainingSeconds,
  isActiveOrder,
  LEDGER_ENTRY_META,
  ORDER_PAYMENT_STATUS_META,
  REFUND_STATUS_META,
  SETTLEMENT_STATUS_META,
} from "@/shared/utils/order";

function buildOrder(overrides: Partial<OrderDetail> = {}): OrderDetail {
  return {
    id: 1,
    order_code: "ORD-20261230-ABCD",
    order_type: "self_order",
    table_number: "05",
    pickup_mode: "asap",
    scheduled_pickup_at: null,
    estimated_ready_at: "2026-12-30T15:40:00+07:00",
    subtotal_amount: 23000,
    service_fee_amount: 1000,
    total_amount: 24000,
    payment_status: "paid",
    overall_status: "in_progress",
    payment: null,
    tenant_orders: [],
    created_at: "2026-12-30T15:25:00+07:00",
    updated_at: "2026-12-30T15:25:00+07:00",
    ...overrides,
  };
}

describe("order utilities", () => {
  it("formats QRIS countdown as MM:SS and clamps negative values to 00:00", () => {
    expect(formatCountdown(599)).toBe("09:59");
    expect(formatCountdown(65)).toBe("01:05");
    expect(formatCountdown(0)).toBe("00:00");
    expect(formatCountdown(-15)).toBe("00:00");
  });

  it("computes remaining seconds from ISO timestamp", () => {
    const now = Date.parse("2026-12-30T10:00:00Z");
    expect(getRemainingSeconds("2026-12-30T10:05:30Z", now)).toBe(330);
    expect(getRemainingSeconds("2026-12-30T09:59:00Z", now)).toBe(0);
  });

  it("maps KDS next state machine transitions accurately", () => {
    expect(getNextKdsAction("received")?.nextStatus).toBe("cooking");
    expect(getNextKdsAction("cooking")?.nextStatus).toBe("ready");
    expect(getNextKdsAction("ready")?.nextStatus).toBe("picked_up");
    expect(getNextKdsAction("picked_up")).toBeNull();
    expect(getNextKdsAction("cancelled")).toBeNull();
  });

  it("evaluates active orders and progress step correctly", () => {
    expect(isActiveOrder(buildOrder({ overall_status: "pending_payment" }))).toBe(true);
    expect(isActiveOrder(buildOrder({ overall_status: "in_progress" }))).toBe(true);
    expect(isActiveOrder(buildOrder({ overall_status: "ready" }))).toBe(true);
    expect(isActiveOrder(buildOrder({ overall_status: "completed" }))).toBe(false);
    expect(isActiveOrder(buildOrder({ overall_status: "cancelled" }))).toBe(false);

    expect(getOrderProgressStep(buildOrder({ payment_status: "pending" }))).toBe(0);
    expect(getOrderProgressStep(buildOrder({ overall_status: "in_progress" }))).toBe(1);
    expect(getOrderProgressStep(buildOrder({ overall_status: "ready" }))).toBe(3);
    expect(getOrderProgressStep(buildOrder({ overall_status: "completed" }))).toBe(4);
  });

  it("formats dynamic ETA label with active kitchen queue count accurately (PBI-17)", () => {
    expect(formatDynamicEtaLabel(18, 2)).toBe("Estimasi ~18 mnt · 2 antrean dapur");
    expect(formatDynamicEtaLabel(12, 0)).toBe("Estimasi ~12 mnt · Dapur lengang");
    expect(formatDynamicEtaLabel(10)).toBe("Estimasi ~10 mnt");
    expect(formatDynamicEtaLabel(0, 0)).toBe("Estimasi ~1 mnt · Dapur lengang");
  });

  it("provides Indonesian labels for refund, settlement, and ledger statuses (PBI-16 & PBI-18)", () => {
    expect(REFUND_STATUS_META.requested.label).toBe("Diajukan");
    expect(REFUND_STATUS_META.approved.label).toBe("Disetujui");
    expect(REFUND_STATUS_META.processed.label).toBe("Dana Dikembalikan");
    expect(REFUND_STATUS_META.rejected.label).toBe("Ditolak");

    expect(SETTLEMENT_STATUS_META.pending.label).toBe("Menunggu diproses");
    expect(SETTLEMENT_STATUS_META.processing.label).toBe("Sedang ditransfer");
    expect(SETTLEMENT_STATUS_META.paid.label).toBe("Sudah dicairkan");
    expect(SETTLEMENT_STATUS_META.failed.label).toBe("Gagal ditransfer");

    expect(LEDGER_ENTRY_META.refund_debit.label).toBe("Potongan Refund");
    expect(LEDGER_ENTRY_META.settlement_payout.label).toBe("Pencairan Dana");

    expect(ORDER_PAYMENT_STATUS_META.paid.label).toBe("Lunas");
    expect(ORDER_PAYMENT_STATUS_META.partially_refunded.label).toBe("Refund parsial");
    expect(ORDER_PAYMENT_STATUS_META.expired.label).toBe("Kedaluwarsa");
  });

  it("formats positive and negative Rupiah amounts cleanly", () => {
    expect(formatRupiah(18000)).toBe("Rp18.000");
    expect(formatRupiah(0)).toBe("Rp0");
    expect(formatRupiah(-10000)).toBe("-Rp10.000");
  });
});
