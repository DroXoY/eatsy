# Checklist Progres Sprint 4 — EatSy

> **Periode:** Minggu 7–8 (Sprint Final)  
> **Sprint Goal:** Pembeli mendapatkan estimasi waktu siap saji yang dinamis berbasis beban antrean KDS dapur sebelum membayar, tenant & pengelola kantin memiliki dashboard rekap penjualan harian serta pencairan dana (*settlement*) yang akurat dan auditable, serta seluruh peran mendukung alur pembatalan & *refund* parsial per stan secara transparan tanpa mengganggu stan lain dalam transaksi yang sama.  
> **Cakupan:** PBI-16 (8 pt), PBI-17 (8 pt), PBI-18 (13 pt) · **Total: 29 Story Points**

---

## 0. Infrastruktur Database, Konfigurasi & Otorisasi Sprint 4

- [x] Konfigurasi faktor beban antrean KDS (`eta_minutes_per_active_order`) di `backend/config/eatsy.php`
- [x] Migrasi tabel `settlements` (`2026_12_30_300001`), `refunds` (`2026_12_30_300002`), dan foreign key `settlement_id` & `refund_id` pada `tenant_wallet_ledgers` (`2026_12_30_300003`)
- [x] Enums (`SettlementStatus`, `RefundStatus`, label `LedgerEntryType`), Models (`Settlement`, `Refund` + relasi), serta Policies & Gates (`TenantOrderPolicy`, `AdminPolicy`, `AppServiceProvider`)

---

## 1. PBI-17 — Estimasi Waktu Siap Saji Dinamis (8 Poin)

- [x] `EtaCalculatorService` berbasis `max(prep_time_minutes)` + `(antrean KDS aktif ['received', 'cooking'] × menit/antrean)`
- [x] Integrasi `EtaCalculatorService` ke `CartEstimateService`, `ScheduleValidationService`, dan `CheckoutService` (`estimated_prep_minutes` & `estimated_ready_at`)
- [x] Tampilan estimasi per stan + jumlah antrean dapur (mis. `Estimasi ~18 mnt · 2 antrean dapur`) dan estimasi gabungan di `/cart` (`CartPage`, `CartTenantGroup`) & `/checkout` (`CheckoutPage`)

---

## 2. PBI-16 — Rekap Penjualan Harian & Settlement Tenant (8 Poin)

- [x] `FinanceSummaryService` & `SettlementService` (pembukuan `settlement_payout` atomik & idempoten dengan `lockForUpdate` + validasi saldo tersedia)
- [x] Endpoint Tenant (`GET /api/v1/tenant/finance/summary`, `GET /api/v1/tenant/finance/settlements`) & Endpoint Admin (`GET|POST /api/v1/admin/settlements`, `PATCH /api/v1/admin/settlements/{settlement}`)
- [x] Halaman Keuangan Tenant (`/tenant/finance` — `TenantFinancePage.tsx`) dengan filter rentang tanggal, KPI ringkasan, rekap penjualan harian, riwayat mutasi ledger, dan tabel riwayat settlement
- [x] Halaman Settlement Admin (`/admin/settlements` — `AdminSettlementsPage.tsx` + `CreateSettlementModal.tsx`) untuk membuat pencairan dana per tenant dan memperbarui status + nomor bukti transfer

---

## 3. PBI-18 — Pembatalan & Refund Parsial per Stan (13 Poin)

- [x] `RefundService` (`DB::transaction` + `lockForUpdate` + idempotent `refund_debit` ledger + restock `stock_movements: order_cancelled` + sinkronisasi `orders.payment_status` & `overall_status`) beserta events `TenantOrderCancelled`, `RefundStatusUpdated`, `MenuStockUpdated`
- [x] Endpoint Mahasiswa (`POST /api/v1/orders/sub/{tenantOrder}/refund-request`), Tenant (`POST /api/v1/tenant/orders/{tenantOrder}/cancel`), dan Admin (`GET /api/v1/admin/refunds`, `PATCH /api/v1/admin/refunds/{refund}`)
- [x] UI Mahasiswa di `/orders/:orderCode` (`OrderTrackingPage.tsx`) & `/history` (`HistoryPage.tsx`): tombol *"Ajukan Pembatalan"* (saat `Diterima`), modal alasan (`RefundReasonModal.tsx`), dan badge status refund transparan (`RefundStatusBadge.tsx`)
- [x] UI KDS Tenant (`/tenant` — `KdsOrderCard.tsx`, `TenantDashboardPage.tsx`): aksi sekunder *"Batalkan / Bahan Habis"* + modal konfirmasi alasan pada kartu pesanan
- [x] UI Panel Admin (`/admin/refunds` — `AdminRefundsPage.tsx`): daftar pengajuan & riwayat refund parsial dengan tombol Setujui, Tolak, dan Tandai Dana Dikembalikan

---

## 4. Verifikasi & Definition of Done (DoD — Full Regression)

- [x] PHPUnit feature tests baru (`DynamicEtaCalculationTest`, `FinanceAndSettlementTest`, `PartialRefundTest`) & seluruh suite Sprint 1–4 (`php artisan test` — **26 tests, 390 assertions**) 100% lolos
- [x] Laravel Pint (`php vendor/bin/pint --test`) lolos tanpa pelanggaran gaya
- [x] Migrasi & seeder MySQL Laragon `eatsy` (`2026_12_30_300001`–`300003`) berhasil dijalankan
- [x] Frontend typecheck (`tsc --noEmit`), Vitest unit tests (`cart.test.ts`, `order.test.ts`, `schedule.test.ts` — **15 tests**), dan production build PWA (`vite build`) 100% lolos tanpa error
