# Checklist Progres Sprint 3 — EatSy

> **Periode:** Minggu 5–6  
> **Sprint Goal:** Mahasiswa dapat memantau status pesanan lintas stan secara *real-time* lengkap dengan notifikasi browser & in-app saat pesanan siap diambil, melakukan *pre-order* terjadwal dari kelas sesuai jam operasional kantin, menerima kode pengambilan unik yang diverifikasi di KDS tenant, serta pengelola kantin dapat mengelola stan tenant dan memantau transaksi berjalan lewat Panel Admin.  
> **Cakupan:** PBI-11 (5 pt), PBI-12 (8 pt), PBI-13 (5 pt), PBI-14 (8 pt), PBI-15* (8 pt — uji pilot lapangan/non-kode) · **Total: 34 Story Points**

---

## 0. Infrastruktur Database & Real-Time Sprint 3

- [x] Migrasi tabel `notifications` (`2026_12_30_200001_create_notifications_table`) untuk notifikasi in-app persisten saat pesanan siap diambil
- [x] Konfigurasi jam operasional kantin, zona waktu (`Asia/Jakarta`), dan minimal jeda persiapan pre-order di `backend/config/eatsy.php`
- [x] Broadcast channel `private-admin.monitoring` di `backend/routes/channels.php` dan event `OrderActivityLogged`

---

## 1. PBI-11 — Pelacakan Status Real-Time & Notifikasi Browser (5 Poin)

- [x] Event `TenantOrderStatusUpdated` membawa data stan, status, `status_label`, dan `pickup_code`, serta `KdsOrderService` mencatat `OrderReadyNotification` ke tabel `notifications` saat status berubah menjadi `ready`
- [x] Endpoint in-app notifications (`GET /api/v1/notifications`, `PATCH /api/v1/notifications/{notificationId}/read`, `PATCH /api/v1/notifications/read-all`) via `NotificationService` & `NotificationController`
- [x] Halaman Tracking (`/orders/:orderCode`) dengan status per stan, tombol aktifkan notifikasi browser, dan banner notifikasi siap ambil yang tetap tersimpan meski browser sempat tertutup
- [x] Hook Web Notification API (`useOrderNotifications`) dengan fallback *in-app toast banner* + *audio chime* (`playOrderReadyChime`) saat izin ditolak atau di iOS non-PWA

---

## 2. PBI-12 — Pre-Order Terjadwal dari Kelas & Konteks QR Meja (8 Poin)

- [x] `ScheduleValidationService` untuk validasi `order_type` (`self_order` vs `pre_order`), `table_number`, `pickup_mode` (`asap` vs `scheduled`), jam operasional tenant/kantin, dan minimal jeda persiapan pada `CartEstimateService` & `CheckoutService`
- [x] Banner konteks jelas pada `/preorder` (Pre-Order dari Kelas) dan `/canteen?table=XX` (Self-Order Meja #XX) beserta tautan beralih mode
- [x] Bottom sheet / modal pemilihan jadwal pengambilan (`PickupScheduleSheet`) di halaman Checkout (preset slot jam + input manual tervalidasi sesuai jam buka)
- [x] Badge sorotan jadwal `Pre-Order · HH:mm` pada kartu pesanan di layar KDS Tenant (`KdsOrderCard`)

---

## 3. PBI-13 — Kode Pengambilan Unik & Verifikasi KDS (5 Poin)

- [x] Endpoint `POST /api/v1/tenant/orders/{tenantOrder}/verify-pickup` di `KdsOrderService` + `TenantOrderPolicy` (tolak `422 ORDER_NOT_READY` / `INVALID_PICKUP_CODE` jika status belum `ready` atau kode tidak cocok)
- [x] Tampilan menonjol bukti kode pengambilan unik per stan pada halaman Tracking mahasiswa lengkap dengan tombol salin kode
- [x] Modal Verifikasi Kode Pengambilan (`PickupVerificationModal`) di layar KDS Tenant (`/tenant`) menggantikan klik langsung `"Sudah diambil"`

---

## 4. PBI-14 — Panel Admin Pengelola Kantin (8 Poin)

- [x] `AdminPolicy`, `AdminOverviewService`, `AdminTenantService`, serta endpoint `GET /api/v1/admin/overview`, `GET|POST /api/v1/admin/tenants`, `PATCH /api/v1/admin/tenants/{tenant}` (pembuatan akun `tenant_owner` + stan dalam satu `DB::transaction` dan penyembunyian otomatis tenant nonaktif dari katalog publik)
- [x] Operational Shell desktop dengan sidebar espresso gelap (`#4b2118`) khusus peran Admin (`OperationalShell.tsx`)
- [x] Halaman `/admin` (`AdminOverviewPage.tsx`) dengan KPI live overview (GMV hari ini, komisi & biaya layanan, transaksi berjalan, status tenant, saldo escrow), performa per stan, dan tabel transaksi terbaru
- [x] Halaman `/admin/tenants` (`AdminTenantsPage.tsx` + `TenantFormModal.tsx`) dengan pencarian/filter, modal tambah tenant + akun pemilik, edit profil/komisi/jam operasional, dan toggle aktif/nonaktif

---

## 5. PBI-15 — Uji Kegunaan & Pilot Lapangan (8 Poin · Non-Kode)

- [ ] Persiapan skenario uji lapangan & cetak QR meja pilot untuk kantin Universitas Dinamika *(PIC: Novian & Christian)*
- [ ] Uji kegunaan (*usability testing*) bersama minimal 5 mahasiswa untuk alur scan QR, *pre-order* kelas, checkout QRIS, dan notifikasi siap ambil *(PIC: Novian & Michael)*
- [ ] Uji operasional layar dapur (KDS) & verifikasi kode ambil bersama minimal 3 tenant kantin *(PIC: Michael, Frederick & Fawwaz)*
- [ ] Dokumentasi umpan balik pilot, temuan bug/UX, dan penyesuaian parameter operasional untuk Sprint 4 *(PIC: Seluruh Scrum Team)*

---

## 6. Verifikasi & Definition of Done (DoD)

- [x] PHPUnit feature tests lolos (`AuthTest`, `CatalogAndCartTest`, `TenantMenuManagementTest`, `CheckoutAndStockTest`, `PaymentWebhookAndSplitTest`, `OrderExpiryTest`, `KdsOrderManagementTest`, `PreOrderScheduleValidationTest`, `PickupVerificationAndNotificationsTest`, `AdminPanelTest` — 22 tests, 260 assertions)
- [x] Laravel Pint (`php vendor/bin/pint --test`) lolos tanpa pelanggaran gaya
- [x] Migrasi MySQL Laragon `eatsy` (`2026_12_30_200001_create_notifications_table`) berhasil dijalankan
- [x] Frontend typecheck (`tsc --noEmit`), unit tests Vitest (`cart.test.ts`, `order.test.ts`, `schedule.test.ts` — 13 tests), dan production build PWA (`vite build`) lolos tanpa error
