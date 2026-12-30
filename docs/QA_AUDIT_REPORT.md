# Laporan Audit QA, Keamanan & UI/UX Independen — EatSy

> **Tanggal Audit:** 30 Desember 2026  
> **Ruang Lingkup:** Automated Test & Build Baseline, Uji End-to-End Lintas 3 Peran (Mahasiswa, Tenant KDS, Admin), Audit Keamanan & Integritas Data MySQL, serta Audit UI/UX & Responsivitas 3 Viewport  
> **Acuan Spesifikasi:** [PRD.md](./PRD.md), [DESIGN.md](./DESIGN.md), [ARCHITECTURE.md](./ARCHITECTURE.md), [SCHEMA.md](./SCHEMA.md), [RULES.md](./RULES.md)  
> **Lingkungan Uji:** Laragon MySQL 8 (`127.0.0.1:3306`), Laravel API (`127.0.0.1:8000`), Vite React 19 PWA (`localhost:5173`), Laravel Reverb (`127.0.0.1:6001`)  
> **Status Kesiapan Awal:** Perlu Perbaikan Dulu *(0 Critical · 4 High · 6 Medium · 7 Low)*  
> **Status Terkini (Pasca-Perbaikan):** **Siap Demo UAS** *(17/17 temuan telah diperbaiki & diverifikasi ulang)*

---

## 1. Ringkasan Eksekutif & Baseline Pengujian

### 1.1 Automated Test, Lint & Build Baseline

| Pemeriksaan | Perintah | Hasil | Catatan |
| :--- | :--- | :---: | :--- |
| Backend Feature & Unit Tests | `php artisan test` (`backend/`) | **LULUS** | 26/26 test lulus (390 assertions, `2.64s`) — berjalan pada SQLite `:memory:` |
| Backend Code Style (PSR-12) | `php vendor/bin/pint --test` (`backend/`) | **LULUS** | 0 pelanggaran gaya kode |
| Frontend Type Check | `pnpm run typecheck` | **LULUS** | 0 error TypeScript (`strict: true`) |
| Frontend Unit Tests | `pnpm test` (`vitest run`) | **LULUS** | 3 file / 15 test utility lulus (`cart.test.ts`, `order.test.ts`, `schedule.test.ts`) |
| Frontend Production Build | `pnpm run build` | **LULUS (Warning)** | Build selesai dalam `2.79s` (PWA precache 21 entri), namun warning chunk utama `dist/assets/index-*.js` berukuran `623.22 kB` (> 500 kB) |

### 1.2 Ringkasan Verifikasi Fungsional, Keamanan & Data MySQL

| Area Audit | Status | Ringkasan Bukti |
| :--- | :---: | :--- |
| **Rekonsiliasi Saldo MySQL** | **LULUS** | `tenants.current_balance === SUM(tenant_wallet_ledgers.amount)` 100% cocok pada seluruh tenant; running `balance_after`, `orders.total_amount`, `tenant_orders.net_tenant_amount`, serta `menus.stock >= 0` tanpa anomali |
| **Keamanan Webhook & Payment** | **LULUS** | Tanpa `X-Signature` / signature salah ditolak `400`; mismatch nominal ditolak `422`; replay webhook `paid` bersifat idempoten (saldo & ledger tidak ganda) |
| **Integritas Harga & Stok** | **LULUS** | Harga/fee/total manipulatif dari klien diabaikan server; `Idempotency-Key` melindungi double-submit (`200` user sama, `409` user berbeda); simulasi gagal/expired mengembalikan stok secara eksak; menu stok `0` terkunci di katalog & ditolak `422` saat checkout |
| **RBAC & Isolasi IDOR Inti** | **LULUS** | Student → `/tenant/*` & `/admin/*` ditolak `403`; Student B → lihat order / simulasi bayar / ajukan refund Student A ditolak `403`; Tenant A → ubah menu/stok/order/cancel Tenant B ditolak `403` |
| **Validasi Upload Foto Menu** | **LULUS** | File PHP berkedok `.jpg` ditolak `422`; gambar valid tersimpan dengan UUID dan dapat diakses `HTTP 200` via `:8000/storage/*` & `:5173/storage/*` |
| **Responsivitas & Modal (3 Viewport)** | **LULUS (Layout)** | Mobile `390×844`, Tablet KDS `1024×768`, Desktop Admin `1440×900`: **0 horizontal overflow**, **0 console/page error**, **0 HTTP 500 pada alur normal**, dan seluruh 8 modal mengunci scroll belakang (`position: fixed; overflow: hidden`) di atas bottom nav tanpa tombol terpotong |

---

## 2. Daftar Temuan Audit Berdasarkan Tingkat Keparahan

### Critical (0 Temuan)
Tidak ditemukan kebocoran data lintas-peran, kegagalan integritas saldo ledger MySQL, bypass HMAC webhook, atau manipulasi harga sisi klien.

---

### High (4 Temuan)

| ID | Deskripsi Masalah & Dampak | Langkah Reproduksi / Bukti | File & Baris Terkait | Rekomendasi Perbaikan |
| :--- | :--- | :--- | :--- | :--- |
| **H-01** | **HTTP 500 MySQL pada input jam operasional invalid (`25:99`)**<br>Validasi `open_time` dan `close_time` hanya mengecek 2 digit angka (`/^\d{2}:\d{2}(:\d{2})?$/`) tanpa batas jam `00–23` dan menit `00–59`. Di MySQL 8, nilai invalid menabrak kolom `TIME` dan memicu `SQLSTATE[22007]` (**HTTP 500**), sekaligus membocorkan raw SQL saat `APP_DEBUG=true`. Luput dari PHPUnit karena test memakai SQLite. | Kirim `POST /api/v1/admin/tenants` dengan `open_time: "25:99"`, `close_time: "26:99"` → server merespons **HTTP 500** (`SQLSTATE[22007]: Invalid datetime format: 1292 Incorrect time value: '25:99:00' for column 'open_time'`). | `backend/app/Http/Requests/Api/V1/Admin/StoreAdminTenantRequest.php` (L29–L30)<br>`backend/app/Http/Requests/Api/V1/Admin/UpdateAdminTenantRequest.php` (L26–L27) | Perketat validasi menjadi `regex:/^([01]\d\|2[0-3]):[0-5]\d(:[0-5]\d)?$/` (atau `date_format:H:i` / `H:i:s`) pada kedua `FormRequest`. |
| **H-02** | **Bypass verifikasi kode pengambilan (PBI-13) melalui `PATCH /tenant/orders/{id}/status`**<br>Sesuai `PRD.md` FR-G3 & `ARCHITECTURE.md` §5, perubahan status ke `picked_up` wajib melalui `POST /verify-pickup` dengan kode ambil mahasiswa. Namun endpoint `PATCH /status` masih mengizinkan `status: "picked_up"`, sehingga verifikasi kode dapat dilewati langsung via API. | Pada sub-order Seger Bar berstatus `ready`, kirim `PATCH /api/v1/tenant/orders/{id}/status` dengan body `{"status":"picked_up"}` → **HTTP 200** dan status langsung berubah ke `picked_up` tanpa verifikasi `pickup_code`. | `backend/app/Http/Requests/Api/V1/Tenant/UpdateTenantOrderStatusRequest.php` (L23–L31)<br>`backend/app/Services/KdsOrderService.php` (L74–L92) | Hapus `TenantOrderStatus::PickedUp->value` dari `Rule::in(...)` di `UpdateTenantOrderStatusRequest` dan tolak transisi langsung ke `picked_up` pada `KdsOrderService::transitionStatus()`. |
| **H-03** | **KPI Admin Overview (`today_gmv_amount` & `today_subtotal_amount`) overstated saat terjadi refund parsial**<br>Transaksi berstatus `partially_refunded` tetap dijumlahkan penuh dari `orders.total_amount` dan `orders.subtotal_amount` (termasuk sub-order yang sudah dibatalkan), sedangkan `tenant_breakdown` dan `today_commission_amount` mengecualikan sub-order `cancelled`. Akibatnya KPI utama tidak sinkron dengan total rincian per stan. | Setelah transaksi 2 stan (Bu Rini Rp36.000 + Seger Bar Rp5.000) mengalami pembatalan parsial pada Bu Rini, `GET /api/v1/admin/overview` mengembalikan `metrics.today_subtotal_amount = 87000` sementara `SUM(tenant_breakdown.today_gross_amount) = 51000` (selisih Rp36.000) dan `today_gmv_amount = 90000` ikut overstated Rp36.000. | `backend/app/Services/AdminOverviewService.php` (L61–L80) | Hitung `today_subtotal_amount` dari `$todayPaidTenantOrders->sum('subtotal_amount')` (yang sudah memfilter `status != cancelled`) dan `today_gmv_amount = today_subtotal_amount + today_service_fee_amount`. |
| **H-04** | **Direct load / hard-reload ke `/profile` melempar pengguna login ke `/login` & pembersihan sesi terlalu agresif**<br>`RequireAuth` dan `ProfileRouteShell` tidak menunggu state `hydrated` dari Zustand `persist`. Selain itu, `SessionBootstrapper` memanggil `clearSession()` pada *semua* jenis error `getMe()` (termasuk error jaringan sementara/HTTP 500), bukan khusus `401`. | Browser Mobile `390×844`: setelah `mhs1` login dan berhasil mengakses `/orders/*` serta `/history`, membuka URL `http://localhost:5173/profile` secara langsung (full reload) mengarahkan ulang ke `/login` (terjadi 2×; navigasi SPA normal berhasil). | `src/app/router.tsx` (L21–L51)<br>`src/app/providers.tsx` (L28–L49) | Tunggu `hydrated === true` (tampilkan loading singkat) di `RequireAuth` & `ProfileRouteShell`; batasi `clearSession()` di `SessionBootstrapper` hanya untuk `err instanceof ApiError && err.status === 401`. |

---

### Medium (6 Temuan)

| ID | Deskripsi Masalah & Dampak | Langkah Reproduksi / Bukti | File & Baris Terkait | Rekomendasi Perbaikan |
| :--- | :--- | :--- | :--- | :--- |
| **M-01** | **Infinite polling 1 detik & stok tak kembali otomatis jika QRIS kedaluwarsa tanpa queue worker**<br>Pada lingkungan lokal Laragon tanpa `queue:work`/`schedule:work`, `ExpireUnpaidOrderJob` menumpuk di tabel `jobs`. Saat timer QRIS menyentuh `00:00`, `QrisPaymentPanel` memanggil `onRefresh()` setiap 1 detik terus-menerus sementara `OrderController::show()` tidak melakukan lazy-expiry. | Inspeksi MySQL menunjukkan `1` job `ExpireUnpaidOrderJob` belum terproses; pada `QrisPaymentPanel`, `setInterval(..., 1000)` selalu mengeksekusi `onRefresh()` saat `next === 0` selama `payment.status === "pending"`. | `src/features/checkout/QrisPaymentPanel.tsx` (L30–L43)<br>`backend/app/Http/Controllers/Api/V1/OrderController.php` (L36–L61) | Lakukan lazy expiry (`OrderExpiryService::expireOrFailOrder(..., onlyIfPastDue: true)`) di `OrderController::show()` saat `payment` pending sudah melewati `expires_at`, dan batasi pemanggilan `onRefresh()` di `QrisPaymentPanel` agar hanya terpanggil 1× ketika countdown mencapai `0`. |
| **M-02** | **Inkonsistensi angka komisi & refund antara `/tenant/finance` vs `/admin/overview`**<br>Pembatalan parsial mencatat `refund_debit` sebesar `-net_tenant_amount` (`-Rp34.200`) tanpa membalik baris `commission_debit` (`-Rp1.800`). Meski `net_sales_amount` & saldo akhir tetap akurat, `/tenant/finance` masih menampilkan komisi dari order yang batal dan nilai potongan refund (`Rp34.200`) berbeda dari nominal refund di `/admin/refunds` (`Rp36.000`). | Live API `GET /api/v1/tenant/finance/summary` untuk Bu Rini setelah 1 order Rp36.000 batal: `gross=72000, comm=3600, refund_deduct=34200, net=34200, orders=2, cancelled=1`, sementara `/admin/overview` menghitung komisi Bu Rini hanya dari 2 order aktif (`Rp1.800`). | `backend/app/Services/RefundService.php` (L473–L489)<br>`backend/app/Services/FinanceSummaryService.php` (L102–L120) | Selaraskan pembukuan komisi & potongan refund pada rekap keuangan tenant dengan KPI Admin (atau pisahkan label potongan refund netto dan kurangi komisi pesanan batal pada ringkasan komisi). |
| **M-03** | **Pemilik stan nonaktif tetap dapat login (`200`) lalu terjebak error `403`**<br>`AuthService::login()` hanya memeriksa `users.is_active`, tidak memeriksa `tenant->is_active`. Saat admin menonaktifkan stan, pemilik stan tetap masuk ke `/tenant` namun semua endpoint `/tenant/*` mengembalikan `403 Forbidden`. | Admin menonaktifkan tenant via `PATCH /api/v1/admin/tenants/{id}` (`is_active: false`), lalu pemilik tenant login via `POST /api/v1/auth/login` → **HTTP 200**, diikuti `GET /api/v1/tenant/orders` → **HTTP 403**. | `backend/app/Services/AuthService.php` (L36–L46)<br>`backend/app/Services/AdminTenantService.php` (L180–L182) | Tolak login `tenant_owner` dengan pesan informatif saat `$user->tenant?->is_active === false`, dan cabut token Sanctum aktif miliknya saat admin menonaktifkan tenant. |
| **M-04** | **Mengosongkan `"Label promosi"` (`tag`) atau `"Deskripsi"` saat edit menu tidak tersimpan**<br>Nilai kosong dikonversi menjadi `undefined` sebelum dikirim ke API, sehingga key `tag`/`description` tidak ikut dalam payload `PATCH` dan backend mempertahankan nilai lama. | Browser Tablet `1024×768` (`/tenant/menus`): klik Edit pada `"Ayam Geprek Sambal Bawang"` → hapus teks `"Terlaris"` di `"Label promosi"` → Simpan → label pada kartu tetap `"Terlaris"`. | `src/features/tenant-menu/MenuFormDialog.tsx` (L75–L76)<br>`src/services/tenantMenuApi.ts` (L29–L36) | Kirim `tag: tag.trim()` dan `description: description.trim()` (string kosong, bukan `undefined`) saat mode edit agar `TenantMenuService::updateMenu()` menyimpannya sebagai `null`. |
| **M-05** | **Counter badge di header `/admin/refunds` turun ke `0` saat filter tab diganti**<br>Angka `"X menunggu persetujuan"` dan `"Y siap dikembalikan dananya"` dihitung dari array `refunds` hasil filter tab aktif (`?status=...`), bukan total global. | Browser Desktop `1440×900` (`/admin/refunds`): pada tab `"Semua"` tampil `1 siap dikembalikan dananya`; saat klik tab `"Dana Dikembalikan"` atau `"Ditolak"`, badge berubah menjadi `0 siap dikembalikan dananya`. | `src/features/admin/AdminRefundsPage.tsx` (L35–L36) | Kembalikan ringkasan `counts` global dari `GET /api/v1/admin/refunds` atau lakukan penyaringan tab di client dari daftar lengkap. |
| **M-06** | **Ketidakcocokan zona waktu UTC vs WIB pada query `completed_today` KDS**<br>Environment berjalan dengan `APP_TIMEZONE=UTC` sedangkan kantin memakai `Asia/Jakarta` (`UTC+7`). `whereDate('updated_at', today())` mengevaluasi hari UTC sehingga pukul `00:00–06:59 WIB` tab `"Selesai hari ini"` menampilkan data hari kemarin. | Runtime `config('app.timezone') = UTC` vs `config('eatsy.canteen_timezone') = Asia/Jakarta`, berbeda dari `AdminOverviewService` dan `FinanceSummaryService` yang sudah mengonversi batas hari WIB ke app timezone. | `backend/app/Services/KdsOrderService.php` (L48–L55) | Gunakan `whereBetween('updated_at', [$startOfDayWibUtc, $endOfDayWibUtc])` konsisten dengan `AdminOverviewService`. |

---

### Low (7 Temuan & Catatan Kualitas)

| ID | Deskripsi Masalah & Dampak | Bukti / Lokasi | Rekomendasi Perbaikan |
| :--- | :--- | :--- | :--- |
| **L-01** | **Teks enum teknis & Bahasa Inggris masih tampil di beberapa elemen UI**<br>Belum sepenuhnya konsisten dengan aturan Bahasa Indonesia UI (`AGENTS.md` §4). | • Enum mentah `paid`, `partially_refunded`, `expired` pada kolom Total QRIS di `src/features/admin/AdminOverviewPage.tsx` (L386)<br>• Teks `<code>settlement_payout</code>` di `src/features/admin/AdminSettlementsPage.tsx` (L372)<br>• Legend `(tenant_owner)` dan nama preset warna berbahasa Inggris (`Warm Peach`, `Butter Yellow`, dll.) di `src/features/admin/TenantFormModal.tsx` (L6–L12, L188)<br>• Tombol `"Log out"` di `src/features/auth/ProfilePage.tsx` (L183)<br>• Teks `"Stok tersedia 0 porsi"` saat stok habis di `src/features/tenant-menu/TenantMenuCard.tsx` (L80–L91) dan tidak ada tombol `"Batal"` di footer `src/features/tenant-menu/MenuFormDialog.tsx` (L273–L283) | Petakan label `payment_status` ke Bahasa Indonesia, hapus istilah internal DB/role dari teks pengguna, ubah `"Log out"` → `"Keluar"`, tampilkan `"Stok habis"` saat `stock === 0`, dan tambahkan tombol `"Batal"` pada `MenuFormDialog`. |
| **L-02** | **Validasi input berjalan sebelum otorisasi pada Refund & Cancel**<br>Pengguna tidak berhak yang mengirim `reason < 5` karakter menerima `422` alih-alih `403`. | `backend/app/Http/Requests/Api/V1/Tenant/CancelTenantOrderRequest.php` (L11–L14)<br>`backend/app/Http/Requests/Api/V1/Order/StoreRefundRequest.php` (L11–L14) | Pindahkan pengecekan policy (`Gate::allows(...)`) ke dalam `authorize()` pada masing-masing `FormRequest`. |
| **L-03** | **Potensi perbedaan rincian subtotal lokal vs server di `/cart` & format negatif `formatRupiah()`**<br>Daftar per stan di kotak ringkasan `/cart` memakai `localSummary`, sedangkan subtotal/total akhir memakai `serverEstimate`. Selain itu `formatRupiah(-10000)` menghasilkan `"Rp-10.000"`. | `src/features/cart/CartPage.tsx` (L169–L189)<br>`src/shared/utils/format.ts` (L1–L4) | Prioritaskan `serverEstimate.groups` bila tersedia pada ringkasan keranjang dan posisikan tanda minus sebelum `Rp` (`-Rp10.000`). |
| **L-04** | **Kredensial demo & tombol `"Isi demo"` hardcoded tanpa guard environment**<br>Praktis untuk demo UAS, namun berisiko bila langsung dipakai di pilot kampus produksi. | `src/features/auth/LoginPage.tsx` (L16–L36, L166–L176) | Bungkus hint akun demo & tombol `"Isi demo"` dengan flag env (mis. `import.meta.env.VITE_ENABLE_DEMO_HINTS === "true"`). |
| **L-05** | **Bundle JS > 500 kB (`623.22 kB`) & 12,6 MB aset PNG legacy masih tersimpan di `public/assets/`**<br>7 file `.png` lama (`1,5–2,0 MB` per file) ikut tersalin ke `dist/assets/` meskipun aplikasi sudah memakai versi `.webp` (`32–68 KB`). | `public/assets/*.png` (~12,6 MB total)<br>`src/app/router.tsx` (L1–L20) | Hapus 7 file `.png` legacy yang tidak terpakai dan gunakan `React.lazy()` untuk memisahkan chunk rute Admin & Tenant KDS dari Buyer PWA. |
| **L-06** | **Celah cakupan automated test**<br>Test backend seluruhnya berjalan pada SQLite `:memory:` (meloloskan bug strictness MySQL seperti **H-01**); belum ada test otomatis untuk upload MIME palsu, login tenant nonaktif, KPI Admin pasca-refund parsial, penolakan `picked_up` via `PATCH /status`, serta belum ada component/router test di Vitest (baru 3 file utility). | `backend/phpunit.xml` (L24–L25)<br>`backend/tests/Feature/Api/V1/`<br>`src/shared/utils/__tests__/` | Tambahkan test regresi backend untuk **H-01** s.d. **H-03** & upload invalid, jalankan smoke test periodik terhadap MySQL, serta tambahkan component/router test untuk `RequireAuth` & modal utama di Vitest. |
| **L-07** | **Dead branch tombol disabled di `CheckoutPage` & tampilan `/history` untuk non-mahasiswa**<br>Kondisi `if (pickupMode === "scheduled" && !scheduledPickupAt)` pada handler `onClick` tombol checkout tidak pernah tercapai karena tombol sudah `disabled={scheduleInvalid}`. Admin yang membuka `/history` melihat empty state generik mahasiswa. | `src/features/checkout/CheckoutPage.tsx` (L502–L511)<br>`src/features/history/HistoryPage.tsx` (L79–L100) | Sederhanakan logika tombol di `CheckoutPage` dan tampilkan pesan informatif pada `/history` jika pengguna bukan `student`. |

---

## 3. Matriks Hasil Audit UI/UX, Modal & Responsivitas

### 3.1 Audit 3 Viewport

| Peran & Viewport | Rute Diuji | Horizontal Overflow | Console / Page Error | Catatan Utama |
| :--- | :--- | :---: | :---: | :--- |
| **Mahasiswa — Mobile (`390×844`)** | `/canteen?table=5`, `/preorder`, `/cart`, `/login`, `/checkout`, `/orders/:orderCode`, `/history`, `/profile` | **Tidak ada** (`<= 390px`) | **0** | Semua 7 gambar termuat (`naturalWidth > 0`), floating cart bar tidak menimpa bottom nav; ditemukan isu **H-04** saat direct load `/profile` |
| **Tenant KDS — Tablet (`1024×768`)** | `/tenant`, `/tenant/menus`, `/tenant/finance`, `/profile` | **Tidak ada** (`<= 1024px`) | **0** | Grid KDS multi-kolom & tabel keuangan rapi di dalam `overflow-x-auto`; ditemukan isu **M-04** (hapus tag) & **L-01** (copy stok 0) |
| **Admin — Desktop (`1440×900`)** | `/admin`, `/admin/tenants`, `/admin/settlements`, `/admin/refunds` | **Tidak ada** (`<= 1440px`) | **0** | Sidebar gelap espresso + tabel desktop proporsional; ditemukan isu **H-03** (KPI refund), **M-05** (badge counter refund), & **L-01** (enum Inggris) |

### 3.2 Audit 8 Modal / Bottom Sheet

| Modal | Halaman & Viewport | Body Scroll Lock | Di Atas Bottom Nav | Tombol Tidak Terpotong | Catatan |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `PickupScheduleSheet` | `/checkout` (`390×844`) | **Lulus** | **Lulus** | **Lulus** | Validasi jam luar operasional (`17:30`) muncul rapi |
| `RefundReasonModal` (Buyer) | `/orders/:code` (`390×844`) | **Lulus** | **Lulus** | **Lulus** | Seluruh tombol aksi dalam batas viewport `844px` |
| `RefundReasonModal` (KDS) | `/tenant` (`1024×768`) | **Lulus** | **Lulus** | **Lulus** | Presets & tombol konfirmasi tidak terpotong |
| `PickupVerificationModal` | `/tenant` (`1024×768`) | **Lulus** | **Lulus** | **Lulus** | Kode salah (`ES-000`) menampilkan error `422` rapi; kode benar berhasil `picked_up` |
| `MenuFormDialog` | `/tenant/menus` (`1024×768`) | **Lulus** | **Lulus** | **Lulus** | Scroll internal lancar; catatan **M-04** & **L-01** |
| `StockEditorSheet` | `/tenant/menus` (`1024×768`) | **Lulus** | **Lulus** | **Lulus** | Tombol `Habis (0)`, `+5`, `+10`, `+20`, `Simpan stok` penuh & responsif |
| `TenantFormModal` | `/admin/tenants` (`1440×900`) | **Lulus** | **Lulus** | **Lulus** | Wheel scroll tidak menggerakkan body belakang; catatan **L-01** |
| `CreateSettlementModal` | `/admin/settlements` (`1440×900`) | **Lulus** | **Lulus** | **Lulus** | Seluruh field & tombol aksi tampil utuh |

---

## 4. Kesimpulan & Rekomendasi Tindak Lanjut

**Keputusan Kesiapan:** **Perlu Perbaikan Dulu**

Fondasi inti **EatSy** (arsitektur multi-stan, integritas buku besar MySQL, penguncian stok atomik, proteksi webhook HMAC & idempotensi, RBAC/IDOR, serta responsivitas & modal di 3 viewport) sudah **sangat baik dan solid**. Namun, sebelum **Demo UAS**, disarankan menyelesaikan prioritas berikut:

1. **Prioritas Wajib (Sebelum Demo):**
   - **H-01:** Perketat validasi jam operasional `00:00–23:59` agar tidak memicu HTTP 500 di MySQL.
   - **H-02:** Tutup bypass `status: "picked_up"` pada `PATCH /tenant/orders/{id}/status` agar kode pengambilan (PBI-13) wajib diverifikasi.
   - **H-03:** Perbaiki kalkulasi `today_gmv_amount` & `today_subtotal_amount` Admin Overview saat ada refund parsial.
   - **H-04:** Tambahkan guard `hydrated` pada `RequireAuth`/`ProfileRouteShell` dan batasi `clearSession()` di `SessionBootstrapper` hanya untuk `401`.
2. **Prioritas Sangat Disarankan (Kualitas Demo & Operasional):**
   - **M-01:** Lazy expiry QRIS di `OrderController::show()` + hentikan infinite polling 1 detik.
   - **M-03, M-04, M-05, M-06:** Blokir login tenant nonaktif, perbaiki penghapusan tag/deskripsi menu, perbaiki counter global `/admin/refunds`, dan selaraskan timezone WIB `completed_today` KDS.
   - **L-01:** Rapikan teks enum Inggris/teknis (`paid`, `partially_refunded`, `settlement_payout`, `tenant_owner`, `Log out`) agar 100% Bahasa Indonesia.

---

## 5. Log Verifikasi Pasca-Perbaikan (30 Desember 2026)

Seluruh **17 temuan** (**H-01 s.d. H-04**, **M-01 s.d. M-06**, dan **L-01 s.d. L-07**) telah diperbaiki dan diverifikasi ulang:

| Pemeriksaan Pasca-Perbaikan | Hasil | Detail |
| :--- | :---: | :--- |
| `php artisan test` (`backend/`) | **LULUS** | **27/27 test** (416 assertions, `2.55s`) termasuk test regresi untuk H-01, H-02, H-03, M-01, M-02, M-03, M-04, L-02, dan upload MIME palsu |
| `php vendor/bin/pint --test` | **LULUS** | 0 pelanggaran PSR-12 |
| `pnpm run typecheck` | **LULUS** | 0 error TypeScript (`strict: true`) |
| `pnpm test` (`vitest run`) | **LULUS** | **4 file / 19 test** lulus termasuk `RequireAuth.test.tsx` (hydration guard H-04) dan `order.test.ts` (L-01, L-03) |
| `pnpm run build` | **LULUS (0 Warning)** | Chunk utama turun dari `623.22 kB` → **`471.42 kB`** (`136.62 kB` gzip) lewat `React.lazy()` code-splitting; 7 file PNG legacy (~12,6 MB) dihapus dari `public/assets/` |
| Uji Live API & Rekonsiliasi MySQL 8 | **LULUS** | `open_time=25:99` → `422` (H-01); `PATCH /status {picked_up}` → `422` (H-02); `today_subtotal_amount === SUM(tenant_breakdown)` pasca-refund parsial (H-03); komisi & potongan refund `/tenant/finance` sinkron dengan `/admin/overview` (M-02); login tenant nonaktif → `422` (M-03); unauthorized short reason → `403` (L-02); saldo vs ledger 100% cocok |
| Smoke Test Browser (3 Peran) | **LULUS** | Direct load & hard-reload `/profile` tetap terautentikasi (H-04); hapus & pulihkan `"Label promosi"` berhasil (M-04); label `"Lunas"`, `"Keluar"`, `"Pilih foto"`, `"Batal"`, warna preset Bahasa Indonesia, dan state non-mahasiswa `/history` seluruhnya terverifikasi (0 console error, 0 HTTP error) |

**Keputusan Akhir:** **Siap Demo UAS**

