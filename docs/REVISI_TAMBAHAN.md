# Log Revisi Tambahan & Penyempurnaan — EatSy

> **Tanggal:** 30 Desember 2026  
> **Rujukan Audit:** [QA_AUDIT_REPORT.md](./QA_AUDIT_REPORT.md)  
> **Status Terkini:** **Siap Demo UAS** *(seluruh temuan QA & revisi tambahan terverifikasi lulus)*

Dokumen ini mencatat seluruh perbaikan hasil audit QA serta revisi fungsional dan UX tambahan yang diterapkan setelah implementasi Sprint 1–4 selesai.

---

## 1. Ringkasan Perbaikan Hasil Audit QA (17 Temuan)

Detail lengkap temuan dan bukti reproduksi terdokumentasi di [QA_AUDIT_REPORT.md](./QA_AUDIT_REPORT.md). Ringkasan perbaikan yang telah diterapkan:

| Kode | Kategori | Ringkasan Perbaikan | File Utama |
| :--- | :---: | :--- | :--- |
| **H-01** | High | Memperketat validasi `open_time` & `close_time` (`00:00–23:59`) agar input invalid tidak memicu HTTP 500 di MySQL 8. | `StoreAdminTenantRequest.php`, `UpdateAdminTenantRequest.php` |
| **H-02** | High | Menutup bypass `status: "picked_up"` pada `PATCH /tenant/orders/{id}/status` sehingga status *Sudah diambil* wajib lewat `POST /verify-pickup`. | `UpdateTenantOrderStatusRequest.php`, `KdsOrderService.php` |
| **H-03** | High | Memperbaiki perhitungan `today_subtotal_amount` & `today_gmv_amount` Admin Overview dari sub-order non-cancelled agar sinkron pasca-refund parsial. | `AdminOverviewService.php` |
| **H-04** | High | Menambahkan guard `hydrated` pada `RequireAuth` & `ProfileRouteShell`, serta membatasi `clearSession()` di `SessionBootstrapper` hanya untuk error `401`. | `src/app/router.tsx`, `src/app/providers.tsx` |
| **M-01** | Medium | Menambahkan lazy-expiry QRIS di `OrderController::show()` & `index()`, serta mencegah infinite 1-detik polling pada `QrisPaymentPanel`. | `OrderController.php`, `QrisPaymentPanel.tsx` |
| **M-02** | Medium | Menyelaraskan pelaporan komisi & potongan refund pada `/tenant/finance` agar konsisten dengan `/admin/overview` & `/admin/refunds`. | `FinanceSummaryService.php` |
| **M-03** | Medium | Menolak login `tenant_owner` untuk stan yang dinonaktifkan admin dan mencabut token Sanctum aktif saat tenant dinonaktifkan. | `AuthService.php`, `AdminTenantService.php` |
| **M-04** | Medium | Mengirim string kosong untuk `tag` & `description` saat edit menu agar tenant bisa menghapus label promosi/deskripsi yang sudah ada. | `MenuFormDialog.tsx` |
| **M-05** | Medium | Mengubah `/admin/refunds` agar menyaring tab di sisi klien dari daftar lengkap sehingga counter badge header global selalu akurat. | `AdminRefundsPage.tsx` |
| **M-06** | Medium | Menyelaraskan query `completed_today` KDS ke rentang hari WIB (`Asia/Jakarta`) alih-alih `today()` UTC. | `KdsOrderService.php` |
| **L-01 – L-07** | Low | Melokalisasi teks enum/UI ke 100% Bahasa Indonesia (`ORDER_PAYMENT_STATUS_META`, `"Keluar"`, `"Pilih foto"`, `"Batal"`, `"Stok habis"`, preset warna Indonesia), memindahkan otorisasi ke `FormRequest::authorize()`, memperkuat validasi upload `image`, memperbaiki format negatif `formatRupiah()`, menambahkan `React.lazy()` code-splitting & menghapus 7 file PNG legacy (~12,6 MB), menambahkan guard env pada demo hint login, serta merapikan layout `ProfilePage`, `CartPage`, `CheckoutPage`, dan `HistoryPage`. | Berbagai file backend & frontend |

---

## 2. Revisi Tambahan Pasca-QA

### REV-01 — Perbaikan Redirect Login Pasca-Logout dari `/profile`
- **Masalah:** Saat pengguna logout dari halaman `/profile` lalu login kembali sebagai mahasiswa, aplikasi kadang langsung mengarahkan kembali ke `/profile` alih-alih ke Beranda (`/canteen`).
- **Akar Penyebab:** `ProfilePage` memanggil `clearSession()` sebelum `navigate("/login")`, sehingga `<RequireAuth>` sempat mendeteksi sesi kosong dan melakukan redirect dengan `state: { from: "/profile" }`.
- **Perubahan:**
  - `src/features/auth/ProfilePage.tsx`: Menjalankan `navigate("/login", { replace: true, state: null })` sebelum `clearSession()`.
  - `src/app/router.tsx`: `<RequireAuth>` tidak menyimpan `/profile` sebagai target redirect pasca-login (tetap mempertahankan deep-link sah seperti `/checkout`).
  - `src/features/auth/LoginPage.tsx`: Memfilter `redirectTo` mahasiswa agar tidak pernah mengarah ke `/profile`, `/login`, `/register`, `/tenant/*`, atau `/admin/*` — default selalu ke `/canteen`.
  - `src/app/__tests__/RequireAuth.test.tsx`: Menambahkan unit test regresi untuk `/profile` vs `/checkout`.

---

### REV-02 — Pembatasan Jadwal Pre-Order Khusus Hari Ini (Hapus Opsi "Besok")
- **Masalah:** Pada modal pilih jam Pre-Order (`/checkout`), ketika melewati jam tutup kantin, sistem menampilkan preset `"Besok · HH:MM"` dan toggle `"Hari ini / Besok"`. Sesuai kebijakan kantin, Pre-Order hanya berlaku untuk **hari ini**.
- **Perubahan:**
  - `src/shared/utils/schedule.ts`: Menghapus opsi `isTomorrow` / `forTomorrow` pada `generateScheduleSlots()` dan `validateManualScheduleTime()`; bila jam tutup hari ini sudah terlewati, daftar slot mengembalikan array kosong `[]`.
  - `src/features/checkout/PickupScheduleSheet.tsx`: Menghapus seluruh preset `"Besok"` dan toggle `"Hari ini / Besok"`, serta menampilkan pesan informatif saat jam operasional hari ini sudah berakhir.
  - `backend/app/Services/ScheduleValidationService.php`: Membatasi `$maxAllowedDate = $nowLocal->endOfDay()` agar jadwal hari berikutnya ditolak dengan `422 SCHEDULE_TOO_FAR`.
  - `src/shared/utils/__tests__/schedule.test.ts` & `backend/tests/Feature/Api/V1/PreOrderScheduleValidationTest.php`: Memperbarui unit test & menambahkan assertion penolakan jadwal besok.

---

### REV-03 — Fitur Pengajuan Pencairan Dana Mandiri oleh Tenant (`/tenant/finance`)
- **Kebutuhan:** Pemilik stan tenant dapat mengajukan pencairan saldo siap cair secara mandiri dari halaman Keuangan, lalu pengajuan otomatis masuk ke antrean **Panel Admin → Settlement** (`status = pending`) untuk diproses dan ditransfer.
- **Perubahan:**
  - **Backend:**
    - `backend/routes/api.php`: Menambahkan endpoint `POST /api/v1/tenant/finance/settlements` (`role:tenant_owner`).
    - `backend/app/Http/Requests/Api/V1/Tenant/RequestSettlementRequest.php` *(baru)*: Validasi `period_start`, `period_end`, dan `net_payout_amount`.
    - `backend/app/Services/SettlementService.php`: Menambahkan `requestByTenant()` secara atomik (`DB::transaction()` + `lockForUpdate()`), memvalidasi kelengkapan rekening bank/e-wallet tenant, mengecek saldo siap cair (menghormati `escrow_held_amount` & mencegah *double-booking* antrean `pending`/`processing`), serta menyiarkan event `settlement_requested` ke `admin.monitoring`.
    - `backend/app/Http/Controllers/Api/V1/TenantFinanceController.php`: Menambahkan metode `requestSettlement()`.
  - **Frontend:**
    - `src/services/financeApi.ts` & `src/features/finance/useTenantFinance.ts`: Menambahkan `requestTenantSettlement()` dan mutation hook `useRequestTenantSettlement()`.
    - `src/features/finance/RequestSettlementModal.tsx` *(baru)*: Modal berbasis `ModalOverlay` dengan tombol cepat (`50%`, `Tarik semua`), input nominal, info rekening tujuan, dan rentang periode.
    - `src/features/finance/TenantFinancePage.tsx`: Menambahkan tombol **`Ajukan Pencairan`** pada header & empty state tab *Pencairan dana*, serta otomatis pindah ke tab *Pencairan dana* setelah pengajuan berhasil.
  - **Test:** `backend/tests/Feature/Api/V1/FinanceAndSettlementTest.php` menguji penuh penolakan saat dana masih tertahan di escrow, penolakan nominal berlebih, pencegahan *double-booking*, hingga Admin menandai lunas.

---

### REV-04 — Validasi & Kalkulasi Saldo Siap Cair Berbasis Periode pada Pencairan Dana
- **Masalah:** Pada popup **Ajukan Pencairan**, ketika tenant mengubah `Periode Mulai` atau `Periode Akhir` ke tanggal tanpa transaksi, sistem masih mengizinkan pencairan dana yang berasal dari luar periode tersebut.
- **Perubahan:**
  - `backend/app/Services/EscrowBalanceService.php`: Menambahkan `heldAmountForTenantInRange()` untuk menghitung dana tertahan di escrow khusus pesanan dalam rentang periode terpilih.
  - `backend/app/Services/FinanceSummaryService.php`: Menambahkan field `period_escrow_held_amount`, `period_settled_amount`, dan `period_available_balance` (`min(available_balance, max(0, net_sales_periode - period_escrow_held - period_settled))`) pada respons `GET /api/v1/tenant/finance/summary`.
  - `backend/app/Services/SettlementService.php`: Memvalidasi nominal pencairan terhadap `min($availableBalance, $periodAvailable)` di dalam transaksi `lockForUpdate()`, dan menolak dengan `422 INSUFFICIENT_BALANCE` serta pesan spesifik periode bila periode tidak memiliki saldo siap cair.
  - `src/shared/types/api.ts`, `src/features/finance/useTenantFinance.ts`, & `src/features/finance/RequestSettlementModal.tsx`: Menempatkan input **Periode Mulai / Akhir** di atas, mengambil ulang saldo periode secara dinamis tiap kali tanggal diubah, menampilkan **Saldo siap cair (Periode ini)**, menyinkronkan batas maksimal & tombol cepat, serta menonaktifkan submit bila saldo periode terpilih `Rp0`.
  - `backend/tests/Feature/Api/V1/FinanceAndSettlementTest.php`: Menambahkan pengujian bahwa `period_available_balance = 0` dan pengajuan pada periode kosong (`20–25 Des`) ditolak `422 INSUFFICIENT_BALANCE`.

---

### REV-05 — Tampilan Buyer (Mahasiswa) Adaptif untuk Tablet & Desktop (Mobile Tetap Sama)
- **Kebutuhan:** Tampilan antarmuka pengguna mahasiswa (Buyer) dibuat adaptif saat dibuka di layar tablet maupun desktop (`>= 768px`) layaknya tampilan Tenant KDS dan Panel Admin, sementara tampilan pada ponsel (`< 768px`) tetap dipertahankan sama persis.
- **Perubahan:**
  - `src/app/layouts/BuyerShell.tsx`: Membuka kontainer `max-w-[430px]` menjadi `md:max-w-none` dengan isi terpusat `md:max-w-6xl`, menambahkan navigasi pill horizontal pada top header desktop (`hidden md:flex`), menyembunyikan bottom navigation di layar lebar (`md:hidden`), dan memindahkan floating cart bar ke sudut kanan bawah (`md:bottom-6 md:right-6 md:w-[360px]`).
  - `src/features/catalog/CatalogPage.tsx` & `src/features/catalog/MenuCard.tsx`: Memperluas hero banner dengan panel ringkasan desktop, mengubah seksi *Cara kerja EatSy* menjadi 3 kolom (`md:grid-cols-3`), menempatkan search bar sejajar dengan judul pada layar lebar, serta memperluas grid katalog menu menjadi 3 kolom di tablet (`md:grid-cols-3`) dan 4 kolom di desktop (`lg:grid-cols-4`) dengan tinggi foto `md:h-36`.
  - `src/features/cart/CartPage.tsx`, `src/features/checkout/CheckoutPage.tsx`, & `src/features/tracking/OrderTrackingPage.tsx`: Menambahkan layout 2 kolom dengan panel ringkasan/status sticky (`lg:sticky lg:top-24`) di layar desktop (`lg:`).
  - `src/features/history/HistoryPage.tsx` & `src/features/auth/ProfilePage.tsx`: Mengubah daftar pesanan riwayat menjadi grid 2 kolom (`md:grid-cols-2`) dan halaman profil mahasiswa menjadi 2 kolom (`md:grid-cols-[1fr_280px]`) pada tablet/desktop.

---

### REV-06 — Penyeragaman Gaya Navigasi Top Bar di Mode Non-HP (Mahasiswa, Tenant & Admin)
- **Masalah:** Pada layar tablet/desktop (`>= 768px`), Admin menggunakan sidebar kiri sementara Mahasiswa dan Tenant menggunakan navigasi pill di bagian atas (*top bar*), sehingga gaya navigasi antar peran tidak konsisten.
- **Perubahan:**
  - `src/app/layouts/OperationalShell.tsx`: Mengganti sidebar kiri Admin menjadi **Sticky Top Navigation Bar** bergaya pill (`max-w-6xl`, header `h-16`, pill aktif `bg-espresso text-white`, tombol profil madu di kanan atas) sehingga 100% seragam dengan `BuyerShell` dan panel Tenant KDS pada layar tablet maupun desktop (`>= 768px`), sambil tetap mempertahankan bottom navigation 4 tab pada mobile (`< 768px`).

---

### REV-07 — Penyederhanaan Card Notifikasi pada Halaman Pelacakan Pesanan
- **Masalah:** Card status pasif `"Notifikasi in-app + suara aktif"` / `"Notifikasi browser aktif"` di atas kartu progres pesanan pada `/orders/:orderCode` memakan ruang visual dan tidak diperlukan, padahal yang berguna hanyalah tombol ajakan aktivasi saat izin notifikasi browser belum dinyalakan.
- **Perubahan:**
  - `src/features/tracking/OrderTrackingPage.tsx`: Menampilkan card **"Aktifkan notifikasi siap ambil"** hanya ketika `permission === "default"` (izin notifikasi browser tersedia namun belum dinyalakan) dan menyembunyikannya saat sudah aktif (`granted`) atau tidak didukung/ditolak (`denied`/`unsupported`), sambil tetap menjaga fungsi `notifyOrderReady()` (toast + suara) dan banner *Siap diambil* tetap aktif.

---

### REV-08 — Sinkronisasi Instan Badge `STAN BUKA / STAN TUTUP` pada Header KDS (`/tenant`)
- **Masalah:** Ketika tenant mengklik tombol **Tutup stan** atau **Buka stan** di halaman `/tenant`, badge status `STAN BUKA · 08.00–16.00` di bagian atas tidak langsung berubah dan baru memperbarui setelah halaman di-refresh.
- **Akar Penyebab:** `useToggleTenantStatus()` hanya menginvalidasi `tenantKeys.menus()` dan `catalogKeys.all`, tanpa memperbarui/menginvalidasi cache query `kdsKeys.orders()` yang digunakan `TenantDashboardPage`.
- **Perubahan:**
  - `src/features/tenant-menu/useTenantMenus.ts`: Memperbarui cache `kdsKeys.orders()` secara langsung via `queryClient.setQueryData()` dan menginvalidasi `kdsKeys.all` saat `onSuccess`, sehingga badge status stan dan label tombol berubah seketika tanpa perlu refresh.

---

## 3. Hasil Verifikasi Akhir

Seluruh pemeriksaan otomatis pasca-revisi lulus tanpa error maupun warning:

| Pemeriksaan | Perintah | Hasil |
| :--- | :--- | :--- |
| Backend Feature & Unit Tests | `php artisan test` (`backend/`) | **28/28 lulus** (464 assertions) |
| Backend Code Style (PSR-12) | `php vendor/bin/pint --test` (`backend/`) | **Lulus** (0 pelanggaran) |
| Frontend Type Check | `pnpm run typecheck` | **Lulus** (0 error) |
| Frontend Unit & Component Tests | `pnpm test` (`vitest run`) | **4 file / 20 test lulus** |
| Frontend Production Build | `pnpm run build` | **Lulus tanpa warning** (chunk utama `465.13 kB` / `134.95 kB` gzip) |
