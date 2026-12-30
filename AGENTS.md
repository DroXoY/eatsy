# EatSy — Workspace Instructions

**EatSy** (*Scan. Bayar. Santap.*) adalah aplikasi **Multi-Merchant Self-Order & Pre-Order** berbasis **Web-QR / PWA** untuk kantin kampus (pilot: Universitas Dinamika).

## Sumber Kebenaran Proyek (Wajib Dibaca Sesuai Konteks Tugas)

Sebelum mengubah arsitektur, UI, database, atau menambah fitur, rujuk dokumentasi berikut di folder `docs/`:

- `docs/PRD.md` — Ruang lingkup proyek (Sprint 1–4, PBI-01 s.d. PBI-18), tujuan, persona, kebutuhan fungsional & non-fungsional, serta Definition of Done.
- `docs/DESIGN.md` — Design tokens warna/tipografi (`Plus Jakarta Sans`), konfigurasi `@theme` Tailwind v4, spesifikasi komponen, serta pemisahan **Buyer Shell (Mobile PWA)** vs **Operational Shell (KDS Tablet & Admin Desktop)**.
- `docs/ARCHITECTURE.md` — Arsitektur **Laravel 11/12 API + MySQL 8 (Laragon) + Laravel Reverb + React 19 PWA**, struktur folder, alur *checkout/split payment/KDS/refund*, *Payment Gateway Adapter* (`SimulatedQrisGateway`), dan kontrak API `/api/v1`.
- `docs/SCHEMA.md` — ERD, spesifikasi 12 tabel MySQL, aturan integritas (`BIGINT` IDR, *immutable ledger*, *snapshot pricing*, `lockForUpdate`), dan data seeder awal.
- `docs/RULES.md` — Standar implementasi berbasis **SOLID**, *clean code*, aturan Laravel & React/TypeScript, keamanan webhook/RBAC, konvensi Git, dan skenario testing wajib.

## Tech Stack Utama

- **Frontend (PWA):** React 19, TypeScript 5.7, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), TanStack Query, Zustand, React Router, Laravel Echo.
- **Backend (API & Realtime):** Laravel 11/12 (PHP 8.3+), Laravel Sanctum, Laravel Reverb (WebSocket).
- **Database & Environment:** MySQL 8.0+ (InnoDB) berjalan di **Laragon** (`c:\laragon\www\eatsy`).

## Aturan Ringkas yang Selalu Berlaku

1. **SOLID & Modularitas:** Jangan menumpuk fitur baru ke dalam satu file monolitik (`src/App.tsx`); pecah per domain/fitur dan jaga controller Laravel tetap tipis (*thin controller*, logika bisnis di `Services`).
2. **Integritas Keuangan & Stok:** Harga, subtotal, biaya layanan, dan komisi selalu dihitung di server dalam `BIGINT` IDR; operasi stok, split payment, dan refund wajib memakai `DB::transaction()` + `lockForUpdate()`.
3. **Tailwind CSS v4:** Gunakan `@import 'tailwindcss';` dan token `@theme` di `src/index.css`. Semua gaya elemen global (`html`, `body`, `button`, `input`) **wajib** di dalam `@layer base { ... }` agar tidak menimpa utility classes Tailwind, dan jangan menduplikasi Preflight Tailwind.
4. **Bahasa UI:** Seluruh teks antarmuka pengguna, pesan validasi, dan notifikasi menggunakan **Bahasa Indonesia** yang ringkas dan ramah pengguna.
