import type { RefundStatus } from "@/shared/types/api";
import { REFUND_STATUS_META } from "@/shared/utils/order";

export function RefundStatusBadge({
  status,
  className = "",
}: {
  status: RefundStatus;
  className?: string;
}) {
  const meta = REFUND_STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${meta.badgeClass} ${className}`}
    >
      Refund · {meta.label}
    </span>
  );
}
