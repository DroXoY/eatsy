# Checklist Progres Sprint 2 — EatSy

> **Periode:** Minggu 3–4  
> **Sprint Goal:** Mahasiswa dapat melihat stok *real-time* tanpa *reload*, menyelesaikan *single checkout* QRIS lintas stan dengan pemecahan saldo otomatis (*escrow & split payment*), dan tenant menerima pesanan lunas secara *real-time* di layar KDS lengkap dengan suara notifikasi serta tombol status dapur 1-ketuk.  
> **Cakupan:** PBI-06 (8 pt), PBI-07 (8 pt), PBI-08 (8 pt), PBI-09 (10 pt), PBI-10 (8 pt) · **Total: 42 Story Points**

---

## 0. Infrastruktur Database & Real-Time (Laravel Reverb)

- [x] Pemasangan `laravel/reverb` (`^1.15`, backend) serta `qrcode.react`, `laravel-echo`, `pusher-js` (frontend)
- [x] Migrasi & model Sprint 2: `orders`, `tenant_orders`, `tenant_order_items`, `payments`, `tenant_wallet_ledgers`, dan foreign key `stock_movements.tenant_order_id`
- [x] Setup Laravel Reverb, `routes/channels.php` (auth Sanctum `/api/broadcasting/auth`), `SafeBroadcast`, dan Broadcast Events via `DB::afterCommit` (`MenuStockUpdated`, `TenantOrderCreated`, `OrderPaymentConfirmed`, `TenantOrderStatusUpdated`)
- [x] Konfigurasi `echoClient.ts` di frontend dengan *fallback polling* otomatis saat WebSocket tidak aktif

---

## 1. PBI-06 — Sinkronisasi Stok Real-Time & Anti-Overselling (8 Poin)

- [x] Penguncian stok atomik (`DB::transaction()` + `orderBy('id')->lockForUpdate()`) pada checkout dan pengembalian stok otomatis saat kedaluwarsa/gagal
- [x] Pancaran event `MenuStockUpdated` saat checkout, expiry, ubah stok tenant, ubah ketersediaan menu, atau buka/tutup stan
- [x] Listener *real-time* (`useCatalogRealtime` + *fallback polling*) pada katalog pembeli agar menu stok `0` otomatis terkunci (`Habis`) tanpa *reload*

---

## 2. PBI-07 — Single Checkout QRIS Dinamis & Webhook (8 Poin)

- [x] Abstraksi `PaymentGatewayInterface` + implementasi `SimulatedQrisGateway` (DIP/OCP/LSP, payload EMVCo + CRC16-CCITT, verifikasi HMAC-SHA256)
- [x] `CheckoutService` (`Idempotency-Key`, perhitungan harga & biaya layanan 100% di server, snapshot item, `stock_movements`) + endpoint `POST /api/v1/checkout`, `GET /api/v1/orders`, `GET /api/v1/orders/{orderCode}`
- [x] Endpoint webhook bertanda tangan HMAC `POST /api/v1/webhooks/payment` + simulator lokal `POST /api/v1/payments/{payment}/simulate`
- [x] `ExpireUnpaidOrderJob` + jadwal per menit di `routes/console.php` untuk auto-restock pesanan kedaluwarsa
- [x] Halaman Checkout QRIS (`/checkout`, `/checkout/:orderCode`) dengan QR code dinamis (`qrcode.react`), *live countdown timer*, tombol simulasi lunas/gagal, dan auto-redirect saat lunas

---

## 3. PBI-08 — Escrow & Split Payment Otomatis per Stan (8 Poin)

- [x] `SplitPaymentService` memecah transaksi lunas ke `tenant_wallet_ledgers` (`escrow_credit`, `commission_debit`) dalam `BIGINT` IDR murni (tanpa *floating point*) dan memperbarui `tenants.current_balance` secara atomik
- [x] Proteksi *idempotency* webhook & ledger agar replay webhook tidak pernah menggandakan kredit saldo tenant

---

## 4. PBI-09 & PBI-10 — KDS Tenant Real-Time, Notifikasi Suara & Alur Status (18 Poin)

- [x] `KdsOrderService`, `TenantOrderPolicy`, dan endpoint `GET /api/v1/tenant/orders` serta `PATCH /api/v1/tenant/orders/{tenantOrder}/status` dengan *state machine* `TenantOrderStatus` (`received → cooking → ready → picked_up`)
- [x] Layar KDS Tenant (`/tenant`) responsif grid tablet/desktop dengan pesanan masuk otomatis, notifikasi suara (*Web Audio chime* + toggle mute/unmute), tampilan saldo bersih escrow, dan tombol 1-ketuk ubah status dapur
- [x] Halaman Tracking dasar (`/orders/:orderCode`), riwayat pesanan (`/history`), dan kartu Pesanan Aktif di beranda katalog yang langsung merefleksikan pembaruan status KDS

---

## 5. Verifikasi & Definition of Done (DoD)

- [x] PHPUnit feature tests lolos (`AuthTest`, `CatalogAndCartTest`, `TenantMenuManagementTest`, `CheckoutAndStockTest`, `PaymentWebhookAndSplitTest`, `OrderExpiryTest`, `KdsOrderManagementTest` — 16 tests, 167 assertions)
- [x] Laravel Pint (`php vendor/bin/pint --test`) lolos tanpa pelanggaran gaya
- [x] Migrasi MySQL Laragon `eatsy` (6 migrasi Sprint 2) berhasil dijalankan tanpa error
- [x] Frontend typecheck (`tsc --noEmit`), Vitest unit tests (`cart.test.ts`, `order.test.ts` — 9 tests), dan production build PWA (`vite build`) lolos tanpa error
