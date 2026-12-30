# Checklist Progres Sprint 1 — EatSy

> **Periode:** Minggu 1–2  
> **Sprint Goal:** Mahasiswa dapat membuka EatSy tanpa instalasi, melihat katalog multi-stan yang dikelola tenant, dan mengumpulkan pesanan ke satu keranjang, serta izin pilot kantin disepakati.  
> **Cakupan:** PBI-01 (5 pt), PBI-02 (5 pt), PBI-03 (8 pt), PBI-04 (5 pt), PBI-05* (5 pt — validasi non-kode) · **Total: 28 Story Points**

---

## 0. Setup Environment & Infrastruktur

- [x] Pengecekan environment Laragon (PHP 8.4.12, Composer 2.10.1, MySQL 8.4.3, Node v26.14.0, pnpm 11.5.2)
- [x] Inisialisasi backend Laravel API + Laravel Sanctum di `backend/`
- [x] Konfigurasi database MySQL Laragon (`eatsy`), migrasi Sprint 1 (`users`, `tenants`, `menu_categories`, `menus`, `stock_movements`), dan seeder awal
- [x] Refaktor konfigurasi Vite (`vite.config.ts`), Tailwind CSS v4 (`@theme` tokens), dan proxy `/api` ke Laravel

---

## 1. PBI-01 — Akses Web-QR / PWA & Autentikasi (5 Poin)

- [x] Konfigurasi PWA (`vite-plugin-pwa`, `manifest.webmanifest`, service worker, dan ikon PWA `192×192`, `512×512`, `apple-touch-icon`)
- [x] Akses langsung tanpa login ke katalog via `/canteen` (mendukung parameter `?table=XX` dari QR meja) dan `/preorder`
- [x] Endpoint Auth `/api/v1/auth/*` (`register`, `login` multi-role via NIM/username/email, `me`, `password`, `logout`) + rate limiting
- [x] Halaman Login multi-role (`student`, `tenant_owner`, `admin`), Registrasi Mahasiswa, dan Profil (ubah kata sandi & logout)

---

## 2. PBI-02 — Katalog Multi-Stan & Kategori Resmi (5 Poin)

- [x] Endpoint publik `GET /api/v1/catalog` mengembalikan stan aktif, kategori resmi (`menu_categories`), dan menu tersedia beserta stok *real-time*
- [x] Optimasi aset foto menu ke format WebP (`< 150 KB`) dengan fallback visual saat gagal muat
- [x] Tampilan katalog responsif 2 kolom mobile dengan pencarian nama menu/stan, filter stan horizontal, dan filter kategori resmi (`Semua`, `Makanan berat`, `Minuman`, `Camilan`)
- [x] Menu dengan `stock = 0` tampil terkunci (grayscale, badge `"Habis"`, tombol `+` nonaktif) dan menu `is_available = false` tersembunyi dari pembeli

---

## 3. PBI-03 — Kelola Menu & Stok Tenant Mandiri (8 Poin)

- [x] Endpoint `PATCH /api/v1/tenant/status` untuk toggle buka/tutup stan
- [x] Endpoint CRUD menu tenant (`GET|POST /api/v1/tenant/menus`, `PATCH|DELETE /api/v1/tenant/menus/{id}`) termasuk upload foto aman (JPG/PNG/WebP maks 5 MB) dan toggle `is_available`
- [x] Endpoint `PATCH /api/v1/tenant/menus/{id}/stock` dengan `DB::transaction()` + `lockForUpdate()` dan pencatatan audit `stock_movements`
- [x] Otorisasi ketat via `RoleMiddleware` & `TenantMenuPolicy` (tenant hanya bisa mengelola menu stannya sendiri)
- [x] Operational Shell responsif (`/tenant` & `/tenant/menus`) lengkap dengan tambah menu, edit detail/foto, toggle aktif/nonaktif, atur stok cepat (`+5/+10/+20`/manual), dan hapus menu (*soft delete*)
- [x] Sinkronisasi otomatis cache katalog pembeli setelah tenant mengubah menu/stok

---

## 4. PBI-04 — Keranjang Multi-Stan & Subtotal per Stan (5 Poin)

- [x] Endpoint `POST /api/v1/cart/estimate` menghitung ulang subtotal per stan, estimasi waktu siap, biaya layanan (`Rp1.000`), total keseluruhan, dan peringatan stok dari server
- [x] `CartStore` (Zustand `persist`) + sinkronisasi batas kuantitas terhadap stok katalog terbaru
- [x] Halaman `/cart` menampilkan pengelompokan item per stan (`CartTenantGroup`) lengkap dengan subtotal tiap stan, biaya layanan, dan total gabungan
- [x] Floating Cart Bar di halaman katalog menampilkan jumlah item, jumlah stan, dan total sementara

---

## 5. PBI-05 — Validasi Tenant & Izin Pengelola Kantin (5 Poin · Non-Kode)

- [ ] Wawancara 2–3 tenant terkait skema biaya/komisi yang disepakati *(PIC: Michael & Linggar)*
- [ ] Izin prinsip pengelola kantin Universitas Dinamika untuk uji pilot terdokumentasi *(PIC: Michael & Linggar)*

---

## 6. Verifikasi & Definition of Done (DoD)

- [x] PHPUnit feature tests backend lolos (`AuthTest`, `CatalogAndCartTest`, `TenantMenuManagementTest` — 10 tests, 72 assertions) + Laravel Pint lolos
- [x] Frontend typecheck (`tsc --noEmit`), unit tests Vitest (`cart.test.ts` — 5 tests), dan production build PWA (`vite build`) lolos
- [x] Verifikasi integrasi end-to-end API Laravel + MySQL `eatsy` (`catalog`, Sanctum login + `/tenant/menus`, `/cart/estimate`)
