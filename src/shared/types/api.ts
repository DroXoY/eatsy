export type UserRole = "student" | "tenant_owner" | "admin";

export type OrderType = "self_order" | "pre_order";

export type PickupMode = "asap" | "scheduled";

export type OrderPaymentStatus =
  | "pending"
  | "paid"
  | "expired"
  | "failed"
  | "partially_refunded"
  | "refunded";

export type OrderOverallStatus =
  | "pending_payment"
  | "in_progress"
  | "ready"
  | "completed"
  | "cancelled";

export type TenantOrderStatus =
  | "pending_payment"
  | "received"
  | "cooking"
  | "ready"
  | "picked_up"
  | "cancelled";

export type PaymentGatewayDriver = "simulated_qris" | "midtrans" | "xendit";

export type PaymentStatus = "pending" | "paid" | "expired" | "failed";

export type StockMovementReason =
  | "order_reserved"
  | "order_expired"
  | "order_cancelled"
  | "manual_restock"
  | "manual_adjust";

export type LedgerEntryType =
  | "escrow_credit"
  | "commission_debit"
  | "refund_debit"
  | "settlement_payout";

export type SettlementStatus = "pending" | "processing" | "paid" | "failed";

export type RefundStatus = "requested" | "approved" | "processed" | "rejected";

export interface ApiMeta {
  timestamp: string;
}

export interface ApiSuccessResponse<T> {
  success: true;
  message: string;
  data: T;
  meta?: ApiMeta;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  error_code?: string;
  errors?: Record<string, string[]>;
}

export interface TenantSummary {
  id: number;
  name: string;
  slug: string;
  specialty: string | null;
  initials: string;
  badge_color: string;
  is_open: boolean;
  is_active: boolean;
  open_time: string;
  close_time: string;
  default_prep_minutes: number;
  commission_rate_bps?: number;
  current_balance?: number;
  menus_count?: number;
}

export interface User {
  id: number;
  name: string;
  role: UserRole;
  nim: string | null;
  username: string | null;
  email: string;
  phone: string | null;
  is_active: boolean;
  tenant: TenantSummary | null;
}

export interface AuthSessionData {
  token: string;
  token_type: "Bearer";
  user: User;
}

export interface MenuCategory {
  id: number;
  name: string;
  slug: string;
  sort_order: number;
}

export interface MenuItem {
  id: number;
  tenant_id: number;
  category_id: number;
  name: string;
  description: string | null;
  price: number;
  stock: number;
  unit: string;
  prep_time_minutes: number;
  tag: string | null;
  image_url: string | null;
  is_available: boolean;
  tenant: {
    id: number;
    name: string;
    slug: string;
    initials: string;
    badge_color: string;
    is_open: boolean;
  };
  category: {
    id: number;
    name: string;
    slug: string;
  };
}

export interface CatalogResponseData {
  tenants: TenantSummary[];
  categories: MenuCategory[];
  menus: MenuItem[];
}

export interface CartEstimateItem {
  menu_id: number;
  name: string;
  price: number;
  quantity: number;
  available_stock: number;
  unit: string;
  line_total: number;
  image_url: string | null;
  prep_time_minutes: number;
}

export interface CartEstimateTenantGroup {
  tenant: {
    id: number;
    name: string;
    slug: string;
    initials: string;
    badge_color: string;
    is_open: boolean;
    open_time?: string;
    close_time?: string;
  };
  base_prep_minutes?: number;
  active_queue_count?: number;
  queue_delay_minutes?: number;
  estimated_prep_minutes: number;
  estimated_ready_at?: string | null;
  item_count: number;
  subtotal_amount: number;
  items: CartEstimateItem[];
}

export interface CartEstimateWarning {
  menu_id: number;
  menu_name: string | null;
  code:
    | "MENU_NOT_FOUND"
    | "MENU_UNAVAILABLE"
    | "TENANT_CLOSED"
    | "INSUFFICIENT_STOCK"
    | "SCHEDULE_REQUIRED"
    | "SCHEDULE_TOO_SOON"
    | "SCHEDULE_TOO_FAR"
    | "OUTSIDE_OPERATING_HOURS"
    | "OPERATING_HOURS_CONFLICT"
    | "INVALID_SCHEDULE_FORMAT"
    | "INVALID_SCHEDULE";
  message: string;
  available_stock?: number;
}

export interface CartScheduleInfo {
  timezone: string;
  open_time: string;
  close_time: string;
  min_lead_minutes: number;
  earliest_pickup_at: string;
  is_valid: boolean;
  error_code: string | null;
  error_message: string | null;
}

export interface CartEstimateData {
  groups: CartEstimateTenantGroup[];
  item_count: number;
  tenant_count: number;
  subtotal_amount: number;
  service_fee_amount: number;
  total_amount: number;
  max_estimated_prep_minutes: number;
  total_active_queue_count?: number;
  eta_minutes_per_queue?: number;
  estimated_ready_at?: string | null;
  order_type?: OrderType;
  table_number?: string | null;
  pickup_mode?: PickupMode;
  scheduled_pickup_at?: string | null;
  schedule?: CartScheduleInfo;
  warnings: CartEstimateWarning[];
}

export interface StockMovement {
  id: number;
  menu_id: number;
  change_qty: number;
  stock_before: number;
  stock_after: number;
  reason: StockMovementReason;
  actor_name: string | null;
  created_at: string;
}

export interface PaymentInfo {
  id: number;
  gateway: PaymentGatewayDriver;
  external_reference: string;
  qris_payload: string;
  amount: number;
  status: PaymentStatus;
  expires_at: string;
  paid_at: string | null;
  can_simulate: boolean;
}

export interface TenantOrderItem {
  id: number;
  menu_id: number;
  menu_name: string;
  unit_price: number;
  quantity: number;
  line_total: number;
  notes: string | null;
}

export interface TenantOrder {
  id: number;
  order_id: number;
  order_code?: string;
  order_type?: OrderType;
  table_number?: string | null;
  pickup_mode?: PickupMode;
  scheduled_pickup_at?: string | null;
  customer?: {
    id: number;
    name: string;
    nim: string | null;
  } | null;
  tenant_id: number;
  tenant?: {
    id: number;
    name: string;
    slug: string;
    initials: string;
    badge_color: string;
  };
  pickup_code: string;
  status: TenantOrderStatus;
  status_label: string;
  next_status: TenantOrderStatus | null;
  subtotal_amount: number;
  commission_amount: number;
  net_tenant_amount: number;
  estimated_prep_minutes: number;
  estimated_ready_at: string | null;
  received_at: string | null;
  cooking_at: string | null;
  ready_at: string | null;
  picked_up_at: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  refund?: RefundInfo | null;
  items: TenantOrderItem[];
  created_at: string | null;
}

export interface OrderDetail {
  id: number;
  order_code: string;
  order_type: OrderType;
  table_number: string | null;
  pickup_mode: PickupMode;
  scheduled_pickup_at: string | null;
  estimated_ready_at: string | null;
  subtotal_amount: number;
  service_fee_amount: number;
  total_amount: number;
  payment_status: OrderPaymentStatus;
  overall_status: OrderOverallStatus;
  customer?: {
    id: number;
    name: string;
    nim: string | null;
    email?: string;
  } | null;
  payment: PaymentInfo | null;
  tenant_orders: TenantOrder[];
  created_at: string | null;
  updated_at: string | null;
}

export interface KdsOrdersCounts {
  received: number;
  cooking: number;
  ready: number;
  picked_up_today: number;
}

export interface KdsOrdersData {
  tenant: TenantSummary;
  counts: KdsOrdersCounts;
  active_orders: TenantOrder[];
  completed_today: TenantOrder[];
}

export interface MenuStockUpdatedEvent {
  menu_id: number | null;
  tenant_id: number;
  stock: number | null;
  is_available: boolean | null;
  tenant_is_open: boolean;
  reason: string;
  timestamp: string;
}

export interface OrderPaymentConfirmedEvent {
  order_id: number;
  order_code: string;
  payment_status: OrderPaymentStatus;
  overall_status: OrderOverallStatus;
  paid_at: string | null;
}

export interface TenantOrderStatusUpdatedEvent {
  order_id: number;
  order_code: string;
  tenant_order_id: number;
  tenant_id: number;
  tenant_name: string;
  pickup_code: string;
  status: TenantOrderStatus;
  status_label?: string;
  overall_status: OrderOverallStatus;
  updated_at: string;
}

export interface TenantOrderCreatedEvent {
  tenant_order: TenantOrder;
}

export interface InAppNotification {
  id: string;
  kind: string;
  title: string;
  body: string;
  data: {
    order_id?: number;
    order_code?: string;
    tenant_order_id?: number;
    tenant_id?: number;
    tenant_name?: string;
    pickup_code?: string;
    status?: TenantOrderStatus;
    status_label?: string;
  };
  is_read: boolean;
  read_at: string | null;
  created_at: string | null;
}

export interface NotificationsListData {
  unread_count: number;
  notifications: InAppNotification[];
}

export interface AdminOverviewMetrics {
  active_orders_count: number;
  in_progress_orders_count: number;
  today_orders_count: number;
  today_paid_orders_count: number;
  today_gmv_amount: number;
  today_subtotal_amount: number;
  today_service_fee_amount: number;
  today_commission_amount: number;
  today_platform_revenue_amount: number;
  total_tenants_count: number;
  active_tenants_count: number;
  open_tenants_count: number;
  total_escrow_balance: number;
  pending_refunds_count?: number;
  pending_settlements_count?: number;
}

export interface AdminTenantBreakdown {
  id: number;
  name: string;
  slug: string;
  initials: string;
  badge_color: string;
  owner_name: string | null;
  is_active: boolean;
  is_open: boolean;
  open_time: string;
  close_time: string;
  commission_rate_bps: number;
  current_balance: number;
  menus_count: number;
  today_orders_count: number;
  today_gross_amount: number;
  today_commission_amount: number;
  today_net_amount: number;
}

export interface AdminOverviewData {
  metrics: AdminOverviewMetrics;
  tenant_breakdown: AdminTenantBreakdown[];
  recent_orders: OrderDetail[];
}

export interface AdminTenant extends TenantSummary {
  commission_rate_bps: number;
  current_balance: number;
  bank_name: string | null;
  bank_account_number: string | null;
  bank_account_name: string | null;
  tenant_orders_count?: number;
  owner: {
    id: number;
    name: string;
    email: string;
    username: string | null;
    phone: string | null;
    is_active: boolean;
  } | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface AdminOrderActivityEvent {
  activity_type: string;
  order_code: string | null;
  tenant_name: string | null;
  status: string | null;
  total_amount: number | null;
  timestamp: string;
}

export interface RefundInfo {
  id: number;
  order_id: number;
  order_code?: string;
  payment_status?: OrderPaymentStatus;
  customer?: {
    id: number;
    name: string;
    nim: string | null;
    email?: string;
  } | null;
  tenant_order_id: number;
  pickup_code?: string;
  tenant_order_status?: TenantOrderStatus;
  tenant?: {
    id: number;
    name: string;
    initials: string;
    badge_color: string;
  } | null;
  items?: TenantOrderItem[];
  requested_by_user_id: number;
  requester?: {
    id: number;
    name: string;
    role: UserRole;
  } | null;
  approved_by_user_id: number | null;
  approver?: {
    id: number;
    name: string;
    role: UserRole;
  } | null;
  amount: number;
  reason: string;
  status: RefundStatus;
  status_label: string;
  processed_at: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface WalletLedgerEntry {
  id: number;
  tenant_id: number;
  tenant_order_id: number | null;
  pickup_code?: string | null;
  settlement_id: number | null;
  settlement_code?: string | null;
  refund_id: number | null;
  entry_type: LedgerEntryType;
  entry_type_label: string;
  amount: number;
  balance_after: number;
  description: string;
  created_at: string | null;
}

export interface DailySalesRecapRow {
  date: string;
  orders_count: number;
  portions_sold: number;
  gross_amount: number;
  commission_amount: number;
  refund_deduction_amount: number;
  net_amount: number;
}

export interface TenantFinanceSummaryData {
  tenant: {
    id: number;
    name: string;
    initials: string;
    badge_color: string;
    commission_rate_bps: number;
    current_balance: number;
    bank_name: string | null;
    bank_account_number: string | null;
    bank_account_name: string | null;
  };
  period: {
    date_from: string;
    date_to: string;
    timezone: string;
  };
  summary: {
    gross_sales_amount: number;
    commission_amount: number;
    refund_deduction_amount: number;
    net_sales_amount: number;
    settlement_payout_amount: number;
    orders_count: number;
    cancelled_orders_count: number;
    portions_sold: number;
    current_balance: number;
    escrow_held_amount: number;
    pending_settlement_amount: number;
    available_balance: number;
    period_escrow_held_amount?: number;
    period_settled_amount?: number;
    period_available_balance?: number;
  };
  daily_recap: DailySalesRecapRow[];
  ledgers: WalletLedgerEntry[];
}

export interface SettlementRecord {
  id: number;
  tenant_id: number;
  tenant?: {
    id: number;
    name: string;
    initials: string;
    badge_color: string;
    bank_name: string | null;
    bank_account_number: string | null;
    bank_account_name: string | null;
    current_balance: number;
  };
  settlement_code: string;
  period_start: string;
  period_end: string;
  gross_amount: number;
  commission_amount: number;
  refund_deduction_amount: number;
  net_payout_amount: number;
  status: SettlementStatus;
  status_label: string;
  proof_reference: string | null;
  approver?: {
    id: number;
    name: string;
  } | null;
  paid_at: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface TenantSettlementsData {
  tenant: {
    id: number;
    name: string;
    current_balance: number;
    escrow_held_amount: number;
    pending_settlement_amount: number;
    available_balance: number;
    bank_name: string | null;
    bank_account_number: string | null;
    bank_account_name: string | null;
  };
  settlements: SettlementRecord[];
}

export interface AdminSettlementTenantBalance {
  id: number;
  name: string;
  initials: string;
  badge_color: string;
  is_active: boolean;
  current_balance: number;
  escrow_held_amount: number;
  pending_settlement_amount: number;
  available_balance: number;
  bank_name: string | null;
  bank_account_number: string | null;
  bank_account_name: string | null;
}

export interface AdminSettlementsData {
  settlements: SettlementRecord[];
  tenants: AdminSettlementTenantBalance[];
}

export interface TenantOrderCancelledEvent {
  order_id: number;
  order_code: string;
  tenant_order_id: number;
  tenant_id: number;
  tenant_name: string;
  pickup_code: string;
  cancel_reason: string;
  overall_status: OrderOverallStatus;
  payment_status: OrderPaymentStatus;
  cancelled_at: string;
}

export interface RefundStatusUpdatedEvent {
  refund_id: number;
  order_id: number;
  order_code: string;
  tenant_order_id: number;
  tenant_id: number;
  tenant_name: string;
  pickup_code: string;
  amount: number;
  status: RefundStatus;
  status_label: string;
  reason: string;
  payment_status: OrderPaymentStatus;
  overall_status: OrderOverallStatus;
  updated_at: string;
}
