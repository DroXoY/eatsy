# EatSy — Scan. Bayar. Santap.

**EatSy** adalah aplikasi **Multi-Merchant Self-Order & Pre-Order** berbasis **Web-QR / Progressive Web App (PWA)** untuk kantin kampus (studi kasus pilot: **Kantin Universitas Dinamika**, Surabaya).

> *"Jam istirahat itu buat makan, bukan antre."*  
> Mahasiswa cukup memindai QR di meja atau membuka tautan dari kelas, memilih menu dari banyak stan sekaligus, membayar **satu kali lewat QRIS**, lalu datang mengambil makanan saat notifikasi **Siap diambil** muncul — sementara pesanan masuk otomatis ke layar dapur (*Kitchen Display System* / KDS) masing-masing tenant.

---

## Daftar Isi

- [Fitur Utama](#fitur-utama)
- [Tech Stack](#tech-stack)
- [Struktur Proyek](#struktur-proyek)
- [Prasyarat](#prasyarat)
- [Panduan Instalasi (Laragon)](#panduan-instalasi-laragon)
- [Menjalankan Aplikasi](#menjalankan-aplikasi)
- [Akun Demo (Seeder Awal)](#akun-demo-seeder-awal)
- [Daftar Rute Aplikasi](#daftar-rute-aplikasi)
- [Skenario Demo UAS (End-to-End)](#skenario-demo-uas-end-to-end)
- [Pengujian & Kualitas Kode](#pengujian--kualitas-kode)
- [Dokumentasi Proyek](#dokumentasi-proyek)
- [Tim Pengembang](#tim-pengembang)

---

## Fitur Utama

### 1. Pembeli / Mahasiswa (`Buyer Shell` — Mobile-First PWA & Adaptif Tablet/Desktop)
- **Akses Cepat Web-QR & PWA (`PBI-01`):** Dapat langsung menjelajah katalog tanpa login via QR meja (`/canteen?table=5`) atau tautan pre-order kelas (`/preorder`), serta dapat diinstal ke *Home Screen* (PWA). Tampilan adaptif dari 2 kolom (HP) hingga 4 kolom + Sticky Top Navbar & ringkasan sticky (Tablet/Desktop).
- **Katalog Multi-Stan & Stok Real-Time (`PBI-02`, `PBI-06`):** Pencarian menu/stan, filter kartu stan, filter kategori resmi (`Makanan berat`, `Minuman`, `Camilan`), dan penguncian otomatis menu stok `0` tanpa *reload* halaman.
- **Keranjang Lintas Stan & Estimasi Dinamis (`PBI-04`, `PBI-17`):** Pengelompokan item per stan beserta subtotal tiap stan dan estimasi waktu siap dinamis yang dihitung dari waktu masak + kepadatan antrean aktif di KDS tenant.
- **Single Checkout QRIS & Pre-Order Hari Ini (`PBI-07`, `PBI-12`):** 1 kode QRIS dinamis untuk total gabungan lintas stan dengan *live countdown timer*, pilihan ambil cepat (*Self-Order*) atau terjadwal (*Pre-Order dari kelas* khusus jam operasional hari berjalan `08.00–16.00 WIB`), *lazy-expiry* otomatis, serta simulator bayar/gagal untuk demo UAS.
- **Tracking, Notifikasi Browser & Kode Ambil (`PBI-11`, `PBI-13`):** Pelacakan progres 4 tahap per stan, kode pengambilan unik (`ES-XXX`), notifikasi browser otomatis (*Web Notification API* + *fallback* in-app toast & audio chime) saat pesanan siap diambil.
- **Pembatalan / Refund Parsial (`PBI-18`):** Pengajuan pembatalan untuk satu stan tertentu (selama belum dimasak) tanpa mengganggu pesanan stan lain dalam transaksi yang sama.

### 2. Pemilik Stan / Tenant (`Operational Shell` — Sticky Top Navbar & Mobile Bottom Nav)
- **Kitchen Display System Real-Time (`PBI-09`, `PBI-10`):** Pesanan lunas masuk otomatis ke layar dapur khusus stan terkait lengkap dengan notifikasi suara (*Web Audio chime* + toggle mute), badge sorotan `Pre-Order`, dan tombol ubah status 1-ketuk (`Diterima → Dimasak → Siap diambil`).
- **Verifikasi Kode Pengambilan (`PBI-13`):** Status `Sudah diambil` wajib melewati modal verifikasi kode unik pembeli (`POST /verify-pickup`) agar pesanan tidak tertukar sekaligus melepas dana pesanan dari escrow ke saldo siap cair.
- **Kelola Menu & Stok Mandiri (`PBI-03`):** Tambah/edit/hapus (*soft delete*) menu, upload foto (JPG/PNG/WebP maks 5 MB), toggle aktif/nonaktif menu, toggle buka/tutup stan, serta atur stok cepat (`Habis (0)/+5/+10/+20`).
- **Pembatalan Bahan Habis (`PBI-18`):** Membatalkan sub-order jika bahan habis mendadak dengan *auto-restock* dan pembalikan saldo ledger otomatis.
- **Rekap Penjualan, Escrow Hold & Ajukan Pencairan Mandiri (`PBI-08`, `PBI-16`):** Ringkasan omzet harian/rentang tanggal, pemisahan jelas **Saldo Siap Dicairkan** vs **Tertahan di Escrow** (menunggu pesanan diambil), buku besar (*immutable wallet ledger*), serta fitur **Ajukan Pencairan Mandiri** berbasis validasi saldo periode (`50%` / `Tarik semua`).

### 3. Pengelola Kantin / Admin (`Operational Shell` — Sticky Top Navbar Konsisten)
- **Navigasi Konsisten Lintas Peran:** Menggunakan **Sticky Top Navigation Bar** bergaya pill yang seragam dengan Mahasiswa & Tenant di layar tablet/desktop (`>= 768px`), serta Bottom Navigation Bar 4 tab pada mobile (`< 768px`).
- **Monitoring Operasional Live (`PBI-14`):** Dashboard KPI GMV hari ini (terkoreksi refund parsial), total komisi & biaya layanan, transaksi berjalan, status tenant aktif/buka, dan total saldo escrow.
- **Manajemen Tenant (`PBI-14`):** Mendaftarkan stan baru sekaligus akun pemiliknya, mengatur tarif komisi (`basis points`) & jam operasional (`00:00–23:59`), serta mengaktifkan/menonaktifkan stan (otomatis menyembunyikan dari katalog & mencabut sesi pemilik stan).
- **Manajemen Settlement dengan Proteksi Escrow (`PBI-16`):** Menampilkan rincian **Total Saldo**, **Tertahan di Escrow**, dan **Siap Dicairkan** per stan; memproses antrean pencairan (termasuk pengajuan mandiri tenant) dari `pending → processing → paid` dengan validasi wajib nomor bukti transfer.
- **Manajemen Refund Parsial (`PBI-18`):** Meninjau, menyetujui/menolak pengajuan pembatalan mahasiswa, dan menandai pengembalian dana selesai (`processed`).

---

## Tech Stack

| Layer | Teknologi |
| :--- | :--- |
| **Frontend (PWA)** | React 19, TypeScript 5.7, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), `vite-plugin-pwa`, React Router v7, TanStack Query v5, Zustand v5, `qrcode.react`, Laravel Echo + Pusher JS |
| **Backend (API & Realtime)** | Laravel 13 (PHP 8.3+), Laravel Sanctum (Auth Bearer Token), Laravel Reverb (WebSocket) |
| **Database** | MySQL 8.0+ (InnoDB, `BIGINT` IDR, `DB::transaction()` + `lockForUpdate()`) |
| **Payment Gateway** | Adapter Pattern (`PaymentGatewayInterface` → default `SimulatedQrisGateway` dengan EMVCo payload & HMAC-SHA256 webhook, siap diganti Midtrans/Xendit) |
| **Testing & Quality** | PHPUnit 12, Laravel Pint (PSR-12), Vitest 5, Testing Library, TypeScript Strict, `oxfmt` |

---

## Struktur Proyek

```text
c:\laragon\www\eatsy\
├── backend/                     # Aplikasi Laravel API + Sanctum + Reverb
│   ├── app/
│   │   ├── Contracts/           # PaymentGatewayInterface
│   │   ├── Enums/               # UserRole, TenantOrderStatus, PaymentStatus, SettlementStatus, RefundStatus, dll.
│   │   ├── Events/              # Broadcast events real-time via DB::afterCommit
│   │   ├── Http/                # Thin Controllers (/api/v1), FormRequests, API Resources, Middleware
│   │   ├── Jobs/                # ExpireUnpaidOrderJob (auto-restock pesanan kedaluwarsa)
│   │   ├── Models/              # Eloquent Models (12 tabel domain + notifications)
│   │   ├── Policies/            # RBAC & isolasi multi-tenant (TenantMenuPolicy, TenantOrderPolicy, AdminPolicy)
│   │   └── Services/            # CheckoutService, SplitPaymentService, EscrowBalanceService, EtaCalculatorService, KdsOrderService, RefundService, SettlementService, dll.
│   ├── config/eatsy.php         # Parameter bisnis (biaya layanan, jam kantin, faktor antrean ETA, QRIS expiry)
│   ├── database/                # Migrations & InitialDataSeeder
│   └── tests/Feature/           # 28 PHPUnit Feature Tests (464 assertions)
├── src/                         # Frontend React 19 PWA (modular per fitur, lazy-loaded routes)
│   ├── app/                     # Router (React.lazy + hydration guard), Providers, BuyerShell, OperationalShell
│   ├── features/                # auth, catalog, cart, checkout, tracking, history, tenant-menu, finance, refunds, admin
│   ├── services/                # apiClient, echoClient, domain API wrappers
│   └── shared/                  # Komponen UI (ModalOverlay, Icon, States), hooks (useBodyScrollLock), types, utils, audio chimes
├── public/                      # Aset gambar WebP terkompresi (<150 KB) & ikon PWA
├── docs/                        # PRD, DESIGN, ARCHITECTURE, SCHEMA, RULES, Sprint 1–4, QA Audit, Revisi, Pitch Deck, Backlog, PPTX
├── AGENTS.md                    # Instruksi workspace
└── README.md                    # Panduan proyek ini
```

---

## Prasyarat

- **Laragon** (atau environment lokal setara) dengan:
  - **PHP 8.3+** (direkomendasikan 8.4)
  - **Composer 2.x**
  - **MySQL 8.0+**
- **Node.js 20+** dan **pnpm**

---

## Panduan Instalasi (Laragon)

### 1. Buat Database MySQL
Buka Laragon, jalankan **MySQL**, lalu buat database bernama `eatsy` (via HeidiSQL / phpMyAdmin / CLI):

```sql
CREATE DATABASE IF NOT EXISTS eatsy CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 2. Setup Backend (`backend/`)

```powershell
cd c:\laragon\www\eatsy\backend
composer install
Copy-Item .env.example .env
php artisan key:generate
php artisan storage:link
php artisan migrate --seed
```

> Pastikan kredensial `DB_DATABASE=eatsy`, `DB_USERNAME=root`, dan `DB_PASSWORD=` di `backend/.env` sesuai dengan MySQL Laragon Anda.

### 3. Setup Frontend (Root Proyek)

```powershell
cd c:\laragon\www\eatsy
pnpm install
```

Vite sudah dikonfigurasi untuk me-proxy `/api` dan `/storage` langsung ke `http://127.0.0.1:8000` (dapat diubah via `VITE_API_PROXY_TARGET`).

---

## Menjalankan Aplikasi

Buka **3 terminal terpisah** (terminal ke-4 opsional untuk *auto-expire* pesanan belum dibayar):

**Terminal 1 — Laravel API Server (`http://127.0.0.1:8000`):**
```powershell
cd c:\laragon\www\eatsy\backend
php artisan serve --host=127.0.0.1 --port=8000
```

**Terminal 2 — Laravel Reverb WebSocket Server (`ws://127.0.0.1:6001`):**
```powershell
cd c:\laragon\www\eatsy\backend
php artisan reverb:start --host=127.0.0.1 --port=6001
```
*(Catatan: Menggunakan port `6001` agar tidak bentrok dengan port `8080` yang sering dicadangkan Windows/Laragon. Jika Reverb tidak dijalankan, frontend tetap berfungsi normal menggunakan mekanisme **fallback polling** otomatis.)*

**Terminal 3 — Frontend React PWA (`http://localhost:5173`):**
```powershell
cd c:\laragon\www\eatsy
pnpm dev
```

**Terminal 4 (Opsional) — Scheduler Auto-Expire QRIS:**
```powershell
cd c:\laragon\www\eatsy\backend
php artisan schedule:work
```

Akses aplikasi melalui browser di **`http://localhost:5173`**.

---

## Akun Demo (Seeder Awal)

Semua akun dari `InitialDataSeeder` menggunakan kata sandi default: **`password`** *(dapat diubah lewat `EATSY_DEFAULT_SEED_PASSWORD` di `backend/.env`)*.

| Peran | Nama | Username / NIM | Email | Keterangan |
| :--- | :--- | :--- | :--- | :--- |
| **Mahasiswa** | MHS 1 | `mhs1` / `24410100001` | `mhs1@dinamika.ac.id` | Pembeli pilot 1 |
| **Mahasiswa** | MHS 2 | `mhs2` / `24410100002` | `mhs2@dinamika.ac.id` | Pembeli pilot 2 |
| **Mahasiswa** | MHS 3 | `mhs3` / `24410100003` | `mhs3@dinamika.ac.id` | Pembeli pilot 3 |
| **Tenant Owner** | Bu Rini | `rini` | `rini@tenant.com` | **Dapur Bu Rini** (*Ayam & rice bowl*) |
| **Tenant Owner** | Pak Djo | `djo` | `djo@tenant.com` | **Kedai Pak Djo** (*Nasi goreng & mi*) |
| **Tenant Owner** | Kak Sari | `sari` | `sari@tenant.com` | **Seger Bar** (*Minuman dingin*) |
| **Admin Kantin** | Admin Kantin Undika | `admin` | `admin@eatsy.id` | Pengelola kantin & keuangan |

---

## Daftar Rute Aplikasi

- **Umum & Autentikasi:** `/login`, `/register`, `/profile`
- **Mahasiswa (Buyer Shell):**
  - `/canteen` & `/canteen?table=5` — Katalog Multi-Stan (*Self-Order* QR Meja)
  - `/preorder` — Mode *Pre-Order* dari Ruang Kelas
  - `/cart` — Keranjang Multi-Stan & Estimasi Waktu Siap Dinamis
  - `/checkout` & `/checkout/:orderCode` — Single Checkout QRIS & Jadwal Pengambilan
  - `/orders/:orderCode` — Pelacakan Status Real-Time, Kode Ambil, Notifikasi & Refund Parsial
  - `/history` — Riwayat Pesanan Mahasiswa
- **Pemilik Tenant (Operational Shell):**
  - `/tenant` — Layar KDS Pesanan Masuk, Audio Alert & Verifikasi Kode Ambil
  - `/tenant/menus` — Kelola Menu, Upload Foto, Toggle Aktif & Atur Stok Cepat
  - `/tenant/finance` — Rekap Penjualan Harian, Buku Besar Saldo & Riwayat Settlement
- **Pengelola Kantin / Admin (Operational Shell):**
  - `/admin` — Dashboard Monitoring Live & KPI Transaksi
  - `/admin/tenants` — Registrasi & Pengelolaan Stan Tenant
  - `/admin/settlements` — Pencairan Dana (*Settlement*) ke Rekening Tenant
  - `/admin/refunds` — Persetujuan & Pemrosesan Refund Parsial

---

## Skenario Demo UAS (End-to-End)

Untuk mendemokan alur penuh secara *real-time*, buka **3 jendela/profil browser** secara berdampingan:
1. **Jendela 1 (Mahasiswa — Mobile Viewport):** Buka `/canteen?table=5`, masukkan **Ayam Geprek** (*Dapur Bu Rini*) dan **Es Teh Lemon** (*Seger Bar*) ke keranjang → lihat pengelompokan per stan & estimasi waktu dinamis → login `mhs1` (`password`) → checkout → klik **Simulasikan Bayar Lunas** → catat **Kode Pengambilan** di halaman Tracking.
2. **Jendela 2 (Tenant KDS — Mobile/Desktop):** Login `rini@tenant.com` (`password`) → pesanan baru langsung muncul di KDS + bunyi *chime* (perhatikan di `/tenant/finance` dana masih berstatus **Tertahan di Escrow**) → ubah status `Mulai masak` → `Tandai siap` (perhatikan notifikasi & update instan di Jendela 1) → klik `Verifikasi & Sudah diambil` lalu masukkan kode ambil mahasiswa → buka `/tenant/finance` (dana otomatis pindah ke **Saldo Siap Dicairkan**) lalu klik **Ajukan Pencairan**.
3. **Jendela 3 (Admin Kantin — Desktop/Mobile):** Login `admin@eatsy.id` (`password`) → pantau GMV & transaksi di `/admin` → buka `/admin/settlements` (terlihat *Dapur Bu Rini* siap cair & pengajuan pencairannya sudah masuk antrean, sedangkan *Seger Bar* masih terkunci **Tertahan di Escrow** karena belum diambil) → tandai lunas dengan nomor bukti transfer, atau coba proses pembatalan parsial di `/admin/refunds`.

---

## Pengujian & Kualitas Kode

### Backend (Laravel)
```powershell
cd c:\laragon\www\eatsy\backend
php artisan test              # 28 feature tests, 464 assertions
php vendor/bin/pint --test    # Pemeriksaan gaya kode PSR-12
```

### Frontend (React + TypeScript)
```powershell
cd c:\laragon\www\eatsy
pnpm run typecheck            # TypeScript strict check (tsc --noEmit)
pnpm test                     # 4 file / 20 Vitest unit & component tests
pnpm run build                # Production build (0 warning) + PWA Service Worker
```

---

## Dokumentasi Proyek

Seluruh spesifikasi bisnis, desain, arsitektur, basis data, standar koding, laporan QA, revisi pasca-QA, dan catatan progres Sprint tersimpan di folder `docs/`:

- [docs/EatSy Pitch Deck.pdf](docs/EatSy%20Pitch%20Deck.pdf) — Pitch Deck bisnis & riset pengguna
- [docs/Product Backlog EatSy.pdf](docs/Product%20Backlog%20EatSy.pdf) — Scrum Product Backlog (18 PBI, 4 Sprint, 133 Story Points)
- [docs/Presentasi Hasil Akhir Prototype EatSy.pptx](docs/Presentasi%20Hasil%20Akhir%20Prototype%20EatSy.pptx) — Slide presentasi hasil akhir aplikasi (20 slide, Mobile-First + perbandingan Desktop)
- [docs/PRD.md](docs/PRD.md) — Product Requirements Document
- [docs/DESIGN.md](docs/DESIGN.md) — Design System & UI Guidelines
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Technical Architecture, Data Flow & REST/WebSocket Contract
- [docs/SCHEMA.md](docs/SCHEMA.md) — Database Schema & ERD (MySQL 8)
- [docs/RULES.md](docs/RULES.md) — Coding Rules (SOLID, Clean Code, Security & Testing)
- [docs/QA_AUDIT_REPORT.md](docs/QA_AUDIT_REPORT.md) — Laporan Audit QA, Keamanan & UI/UX Independen (17/17 temuan tuntas)
- [docs/REVISI_TAMBAHAN.md](docs/REVISI_TAMBAHAN.md) — Log revisi tambahan & penyempurnaan pasca-QA (`REV-01` s.d. `REV-07`)
- Progres Sprint: [Sprint 1](docs/sprints/sprint-1.md) · [Sprint 2](docs/sprints/sprint-2.md) · [Sprint 3](docs/sprints/sprint-3.md) · [Sprint 4](docs/sprints/sprint-4.md)

---

## Tim Pengembang

**Proyek UAS Technopreneurship — S1 Sistem Informasi, Universitas Dinamika**

| Nama | NIM | Akuntabilitas Scrum | Peran Pitch Deck |
| :--- | :--- | :--- | :--- |
| **Michael Christopher** | 24410100007 | Product Owner | Chief Executive Officer (Hustler) |
| **Novian Ardi Zulfikar** | 24410100013 | Scrum Master | Product Manager (Hipster) |
| **Frederick Ricky Lontaan** | 24410100022 | Developer | Chief Technology Officer (Hacker) |
| **Fawwaz Fayyaz Putra Syahyoan** | 24410100032 | Developer | Front-End Developer (Hacker) |
| **Christian Giovanni Andreas** | 24410100006 | Developer | UI/UX Designer (Hipster) |
| **Linggar Alif Adenio** | 24410100043 | Developer | Finance & Marketing Manager (Hustler) |
