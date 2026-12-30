import type {
  LedgerEntryType,
  OrderDetail,
  OrderOverallStatus,
  OrderPaymentStatus,
  RefundStatus,
  SettlementStatus,
  TenantOrderStatus,
} from "@/shared/types/api";

export interface StatusMeta {
  label: string;
  badgeClass: string;
}

export const TENANT_ORDER_STATUS_META: Record<TenantOrderStatus, StatusMeta> = {
  pending_payment: {
    label: "Menunggu bayar",
    badgeClass: "bg-cream-soft text-ink-secondary",
  },
  received: {
    label: "Diterima",
    badgeClass: "bg-status-received-bg text-status-received-fg",
  },
  cooking: {
    label: "Dimasak",
    badgeClass: "bg-status-cooking-bg text-status-cooking-fg",
  },
  ready: {
    label: "Siap diambil",
    badgeClass: "bg-status-ready-bg text-status-ready-fg",
  },
  picked_up: {
    label: "Sudah diambil",
    badgeClass: "bg-status-done-bg text-ink-secondary",
  },
  cancelled: {
    label: "Dibatalkan",
    badgeClass: "bg-status-received-bg text-danger",
  },
};

export const OVERALL_ORDER_STATUS_META: Record<OrderOverallStatus, StatusMeta> = {
  pending_payment: {
    label: "Menunggu QRIS",
    badgeClass: "bg-status-cooking-bg text-status-cooking-fg",
  },
  in_progress: {
    label: "Sedang diproses",
    badgeClass: "bg-status-received-bg text-status-received-fg",
  },
  ready: {
    label: "Siap diambil",
    badgeClass: "bg-status-ready-bg text-status-ready-fg",
  },
  completed: {
    label: "Selesai",
    badgeClass: "bg-status-done-bg text-ink-secondary",
  },
  cancelled: {
    label: "Dibatalkan",
    badgeClass: "bg-status-received-bg text-danger",
  },
};

export const ORDER_PAYMENT_STATUS_META: Record<OrderPaymentStatus, StatusMeta> = {
  pending: {
    label: "Menunggu bayar",
    badgeClass: "bg-status-cooking-bg text-status-cooking-fg",
  },
  paid: {
    label: "Lunas",
    badgeClass: "bg-status-ready-bg text-status-ready-fg",
  },
  expired: {
    label: "Kedaluwarsa",
    badgeClass: "bg-status-done-bg text-ink-secondary",
  },
  failed: {
    label: "Gagal",
    badgeClass: "bg-status-received-bg text-danger",
  },
  partially_refunded: {
    label: "Refund parsial",
    badgeClass: "bg-status-cooking-bg text-status-cooking-fg",
  },
  refunded: {
    label: "Dana dikembalikan",
    badgeClass: "bg-status-received-bg text-danger",
  },
};

export const REFUND_STATUS_META: Record<RefundStatus, StatusMeta> = {
  requested: {
    label: "Diajukan",
    badgeClass: "bg-status-cooking-bg text-status-cooking-fg",
  },
  approved: {
    label: "Disetujui",
    badgeClass: "bg-status-received-bg text-status-received-fg",
  },
  processed: {
    label: "Dana Dikembalikan",
    badgeClass: "bg-status-ready-bg text-status-ready-fg",
  },
  rejected: {
    label: "Ditolak",
    badgeClass: "bg-status-received-bg text-danger",
  },
};

export const SETTLEMENT_STATUS_META: Record<SettlementStatus, StatusMeta> = {
  pending: {
    label: "Menunggu diproses",
    badgeClass: "bg-status-cooking-bg text-status-cooking-fg",
  },
  processing: {
    label: "Sedang ditransfer",
    badgeClass: "bg-honey-soft text-espresso",
  },
  paid: {
    label: "Sudah dicairkan",
    badgeClass: "bg-status-ready-bg text-status-ready-fg",
  },
  failed: {
    label: "Gagal ditransfer",
    badgeClass: "bg-status-received-bg text-danger",
  },
};

export const LEDGER_ENTRY_META: Record<LedgerEntryType, StatusMeta> = {
  escrow_credit: {
    label: "Penjualan Escrow",
    badgeClass: "bg-status-ready-bg text-status-ready-fg",
  },
  commission_debit: {
    label: "Komisi Platform",
    badgeClass: "bg-status-cooking-bg text-status-cooking-fg",
  },
  refund_debit: {
    label: "Potongan Refund",
    badgeClass: "bg-status-received-bg text-danger",
  },
  settlement_payout: {
    label: "Pencairan Dana",
    badgeClass: "bg-honey-soft text-espresso",
  },
};

export function formatDynamicEtaLabel(
  estimatedMinutes: number,
  activeQueueCount?: number | null,
): string {
  const safeMinutes = Math.max(1, Math.round(estimatedMinutes));
  if (typeof activeQueueCount === "number") {
    if (activeQueueCount > 0) {
      return `Estimasi ~${safeMinutes} mnt · ${activeQueueCount} antrean dapur`;
    }
    return `Estimasi ~${safeMinutes} mnt · Dapur lengang`;
  }
  return `Estimasi ~${safeMinutes} mnt`;
}

export function formatShortDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "-";
  const date = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00+07:00`);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function getNextKdsAction(status: TenantOrderStatus): {
  nextStatus: TenantOrderStatus;
  buttonLabel: string;
  buttonClass: string;
} | null {
  switch (status) {
    case "received":
      return {
        nextStatus: "cooking",
        buttonLabel: "Mulai Masak",
        buttonClass: "bg-espresso text-white hover:bg-espresso-hover",
      };
    case "cooking":
      return {
        nextStatus: "ready",
        buttonLabel: "Tandai Siap Diambil",
        buttonClass: "bg-status-ready-fg text-white hover:opacity-92",
      };
    case "ready":
      return {
        nextStatus: "picked_up",
        buttonLabel: "Verifikasi & Sudah Diambil",
        buttonClass: "bg-honey text-espresso hover:bg-honey/85",
      };
    default:
      return null;
  }
}

export function getOrderProgressStep(order: OrderDetail): number {
  if (order.payment_status === "pending") return 0;
  if (order.overall_status === "cancelled") return 0;
  if (order.overall_status === "completed") return 4;
  if (order.overall_status === "ready") return 3;

  const statuses = order.tenant_orders.map((to) => to.status);
  if (statuses.some((s) => s === "ready" || s === "picked_up")) return 3;
  if (statuses.some((s) => s === "cooking")) return 2;
  return 1;
}

export function isActiveOrder(order: OrderDetail): boolean {
  return (
    order.overall_status === "pending_payment" ||
    order.overall_status === "in_progress" ||
    order.overall_status === "ready"
  );
}

export function getRemainingSeconds(expiresAtIso: string, nowMs: number = Date.now()): number {
  const targetMs = Date.parse(expiresAtIso);
  if (Number.isNaN(targetMs)) return 0;
  return Math.max(0, Math.floor((targetMs - nowMs) / 1000));
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function formatShortTime(iso: string | null | undefined): string {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatShortDateTime(iso: string | null | undefined): string {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
