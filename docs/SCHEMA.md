# Database Schema Documentation — EatSy

> **Database Engine:** MySQL 8.0+ (InnoDB) via Laragon  
> **Charset / Collation:** `utf8mb4` / `utf8mb4_unicode_ci`  
> **Konvensi Moneter:** Seluruh nilai uang (IDR / Rupiah) disimpan sebagai **`BIGINT UNSIGNED`** (bilangan bulat tanpa desimal) untuk menghindari galat *floating point*.  
> **Konvensi Persentase:** Tarif komisi disimpan dalam *basis points* (`SMALLINT UNSIGNED`, mis. `500` = `5.00%`, `0` = `0%`) agar presisi.

---

## 1. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    users ||--o| tenants : "owns (tenant_owner)"
    users ||--o{ orders : "places (student)"
    users ||--o{ stock_movements : "performs"
    users ||--o{ refunds : "requests/approves"
    users ||--o{ settlements : "approves (admin)"

    tenants ||--o{ menus : "has"
    menu_categories ||--o{ menus : "categorizes"
    tenants ||--o{ tenant_orders : "receives"
    tenants ||--o{ tenant_wallet_ledgers : "tracks balance"
    tenants ||--o{ settlements : "receives payout"

    orders ||--o{ tenant_orders : "splits into"
    orders ||--o{ payments : "paid via"
    orders ||--o{ refunds : "may have"

    tenant_orders ||--o{ tenant_order_items : "contains"
    tenant_orders ||--o{ tenant_wallet_ledgers : "credits/debits"
    tenant_orders ||--o| refunds : "cancelled via"
    tenant_orders ||--o{ stock_movements : "reserves/restores"

    menus ||--o{ tenant_order_items : "ordered in"
    menus ||--o{ stock_movements : "logs"

    settlements ||--o{ tenant_wallet_ledgers : "records payout"
    refunds ||--o{ tenant_wallet_ledgers : "records debit"
```

---

## 2. Daftar Tabel & Spesifikasi Kolom

### 2.1 `users`
Menyimpan seluruh akun pengguna lintas peran (`student`, `tenant_owner`, `admin`).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Primary key |
| `name` | `VARCHAR(120)` | `NOT NULL` | Nama lengkap / nama tampilan (mis. `MHS 1`, `Bu Rini`) |
| `role` | `ENUM('student','tenant_owner','admin')` | `NOT NULL, INDEX` | Peran akses RBAC |
| `nim` | `VARCHAR(25)` | `NULL, UNIQUE` | Nomor Induk Mahasiswa (khusus `student`, opsional untuk dosen/staf) |
| `username` | `VARCHAR(60)` | `NULL, UNIQUE` | Alias login cepat (mis. `mhs1`, `mhs2`) |
| `email` | `VARCHAR(150)` | `NOT NULL, UNIQUE` | Email unik pengguna |
| `phone` | `VARCHAR(25)` | `NULL` | Nomor WhatsApp opsional |
| `password` | `VARCHAR(255)` | `NOT NULL` | Hash bcrypt/argon2 |
| `is_active` | `BOOLEAN` | `NOT NULL, DEFAULT 1` | Status aktif akun |
| `remember_token` | `VARCHAR(100)` | `NULL` | Standar Laravel |
| `created_at` | `TIMESTAMP` | `NULL` | Waktu dibuat |
| `updated_at` | `TIMESTAMP` | `NULL` | Waktu diperbarui |

---

### 2.2 `tenants`
Menyimpan profil stan kantin, jam operasional, aturan komisi, rekening pencairan, dan saldo berjalan (`PBI-02`, `PBI-08`, `PBI-14`, `PBI-16`).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Primary key |
| `owner_user_id` | `BIGINT UNSIGNED` | `NOT NULL, UNIQUE, FK -> users.id` | Pemilik stan (`role = tenant_owner`) |
| `name` | `VARCHAR(100)` | `NOT NULL` | Nama stan (mis. `Dapur Bu Rini`) |
| `slug` | `VARCHAR(120)` | `NOT NULL, UNIQUE` | URL slug stan |
| `specialty` | `VARCHAR(120)` | `NULL` | Spesialisasi (mis. `Ayam & rice bowl`) |
| `initials` | `VARCHAR(4)` | `NOT NULL` | Inisial avatar (mis. `BR`, `PD`, `SB`) |
| `badge_color` | `VARCHAR(7)` | `NOT NULL, DEFAULT '#ffede6'` | Warna latar avatar hex |
| `is_open` | `BOOLEAN` | `NOT NULL, DEFAULT 1, INDEX` | Toggle buka/tutup oleh tenant |
| `is_active` | `BOOLEAN` | `NOT NULL, DEFAULT 1, INDEX` | Status aktif oleh Admin Pengelola Kantin (PBI-14) |
| `open_time` | `TIME` | `NOT NULL, DEFAULT '08:00:00'` | Jam buka harian |
| `close_time` | `TIME` | `NOT NULL, DEFAULT '16:00:00'` | Jam tutup harian |
| `default_prep_minutes` | `SMALLINT UNSIGNED` | `NOT NULL, DEFAULT 10` | Dasar perhitungan estimasi waktu masak (PBI-17) |
| `commission_rate_bps` | `SMALLINT UNSIGNED` | `NOT NULL, DEFAULT 0` | Tarif komisi platform dalam basis points (`500` = 5%) |
| `bank_name` | `VARCHAR(60)` | `NULL` | Nama bank / e-wallet untuk *settlement* |
| `bank_account_number` | `VARCHAR(50)` | `NULL` | Nomor rekening tujuan |
| `bank_account_name` | `VARCHAR(120)` | `NULL` | Nama pemilik rekening |
| `current_balance` | `BIGINT` | `NOT NULL, DEFAULT 0` | Saldo bersih terkini yang belum dicairkan (sinkron dengan `tenant_wallet_ledgers`) |
| `created_at` | `TIMESTAMP` | `NULL` | |
| `updated_at` | `TIMESTAMP` | `NULL` | |

---

### 2.3 `menu_categories`
Master kategori menu agar filter tidak lagi bergantung pada field `tag` (memperbaiki keterbatasan di prototipe).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Primary key |
| `name` | `VARCHAR(60)` | `NOT NULL, UNIQUE` | Mis. `Makanan berat`, `Minuman`, `Camilan` |
| `slug` | `VARCHAR(80)` | `NOT NULL, UNIQUE` | Mis. `makanan-berat`, `minuman`, `camilan` |
| `sort_order` | `SMALLINT UNSIGNED` | `NOT NULL, DEFAULT 0` | Urutan tab filter |
| `created_at` | `TIMESTAMP` | `NULL` | |
| `updated_at` | `TIMESTAMP` | `NULL` | |

---

### 2.4 `menus`
Menyimpan katalog menu per stan beserta stok *real-time* dan estimasi masak (`PBI-02`, `PBI-03`, `PBI-06`, `PBI-17`).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Primary key |
| `tenant_id` | `BIGINT UNSIGNED` | `NOT NULL, FK -> tenants.id` | Stan pemilik menu |
| `category_id` | `BIGINT UNSIGNED` | `NOT NULL, FK -> menu_categories.id` | Kategori resmi menu |
| `name` | `VARCHAR(120)` | `NOT NULL` | Nama menu |
| `description` | `TEXT` | `NULL` | Deskripsi singkat / catatan alergen |
| `price` | `BIGINT UNSIGNED` | `NOT NULL` | Harga satuan dalam IDR (mis. `18000`) |
| `stock` | `INT UNSIGNED` | `NOT NULL, DEFAULT 0` | Stok *real-time* tersedia |
| `unit` | `VARCHAR(20)` | `NOT NULL, DEFAULT 'porsi'` | Satuan tampilan (`porsi`, `gelas`, `bungkus`) |
| `prep_time_minutes` | `SMALLINT UNSIGNED` | `NOT NULL, DEFAULT 10` | Waktu masak menu (menit) |
| `tag` | `VARCHAR(40)` | `NULL` | Label promosi opsional (`Terlaris`, `Menu baru`, `Favorit`) |
| `image_url` | `VARCHAR(255)` | `NULL` | Path gambar WebP |
| `is_available` | `BOOLEAN` | `NOT NULL, DEFAULT 1` | Toggle aktif/nonaktif oleh tenant tanpa menghapus menu |
| `created_at` | `TIMESTAMP` | `NULL` | |
| `updated_at` | `TIMESTAMP` | `NULL` | |
| `deleted_at` | `TIMESTAMP` | `NULL` | *Soft delete* agar riwayat pesanan lama tetap utuh |

**Index:** `INDEX idx_menus_catalog (tenant_id, is_available, deleted_at)`, `INDEX idx_menus_category (category_id)`.

---

### 2.5 `orders` (Master Checkout Order)
Merepresentasikan **1 transaksi checkout gabungan** mahasiswa yang dapat mencakup 1 atau beberapa stan sekaligus (`PBI-04`, `PBI-07`, `PBI-12`).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Primary key |
| `order_code` | `VARCHAR(30)` | `NOT NULL, UNIQUE` | Kode transaksi master (mis. `ORD-20261229-0012`) |
| `user_id` | `BIGINT UNSIGNED` | `NOT NULL, FK -> users.id` | Mahasiswa pemesan |
| `order_type` | `ENUM('self_order','pre_order')` | `NOT NULL, DEFAULT 'self_order'` | Sumber pemesanan (QR meja vs tautan kelas) |
| `table_number` | `VARCHAR(20)` | `NULL` | Nomor meja jika berasal dari scan QR meja |
| `pickup_mode` | `ENUM('asap','scheduled')` | `NOT NULL, DEFAULT 'asap'` | Sesegera mungkin atau terjadwal |
| `scheduled_pickup_at` | `TIMESTAMP` | `NULL` | Waktu target ambil jika `pickup_mode = scheduled` |
| `estimated_ready_at` | `TIMESTAMP` | `NULL` | Estimasi gabungan semua stan siap diambil |
| `subtotal_amount` | `BIGINT UNSIGNED` | `NOT NULL` | Jumlah subtotal seluruh stan (IDR) |
| `service_fee_amount` | `BIGINT UNSIGNED` | `NOT NULL, DEFAULT 1000` | Biaya layanan platform per transaksi (IDR) |
| `total_amount` | `BIGINT UNSIGNED` | `NOT NULL` | `subtotal_amount + service_fee_amount` (nominal QRIS) |
| `payment_status` | `ENUM('pending','paid','expired','failed','partially_refunded','refunded')` | `NOT NULL, DEFAULT 'pending', INDEX` | Status pembayaran master |
| `overall_status` | `ENUM('pending_payment','in_progress','ready','completed','cancelled')` | `NOT NULL, DEFAULT 'pending_payment', INDEX` | Agregasi status dari semua `tenant_orders` |
| `idempotency_key` | `VARCHAR(64)` | `NOT NULL, UNIQUE` | Mencegah checkout duplikat saat jaringan lambat |
| `created_at` | `TIMESTAMP` | `NULL, INDEX` | |
| `updated_at` | `TIMESTAMP` | `NULL` | |

---

### 2.6 `tenant_orders` (Sub-Order per Stan & KDS Queue)
Pecahan otomatis dari `orders` untuk **masing-masing stan**. Menjadi sumber data utama KDS tenant, pelacakan status per stan, kode pengambilan, split payment, dan pembatalan parsial (`PBI-08` s.d. `PBI-13`, `PBI-18`).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Primary key |
| `order_id` | `BIGINT UNSIGNED` | `NOT NULL, FK -> orders.id` | Referensi ke master order |
| `tenant_id` | `BIGINT UNSIGNED` | `NOT NULL, FK -> tenants.id` | Stan tujuan pesanan |
| `pickup_code` | `VARCHAR(16)` | `NOT NULL, UNIQUE` | Kode pengambilan unik per stan/transaksi (mis. `ES-254`) |
| `status` | `ENUM('pending_payment','received','cooking','ready','picked_up','cancelled')` | `NOT NULL, DEFAULT 'pending_payment'` | Siklus hidup pesanan di KDS |
| `subtotal_amount` | `BIGINT UNSIGNED` | `NOT NULL` | Total harga item milik stan ini (IDR) |
| `commission_amount` | `BIGINT UNSIGNED` | `NOT NULL, DEFAULT 0` | Potongan komisi platform dari stan ini (IDR) |
| `net_tenant_amount` | `BIGINT UNSIGNED` | `NOT NULL` | Hak bersih tenant (`subtotal_amount - commission_amount`) |
| `estimated_prep_minutes` | `SMALLINT UNSIGNED` | `NOT NULL` | Estimasi waktu masak saat checkout (menit) |
| `estimated_ready_at` | `TIMESTAMP` | `NULL` | Target waktu siap saji stan ini |
| `received_at` | `TIMESTAMP` | `NULL` | Waktu pesanan lunas & masuk KDS |
| `cooking_at` | `TIMESTAMP` | `NULL` | Waktu tenant klik *Mulai masak* |
| `ready_at` | `TIMESTAMP` | `NULL` | Waktu tenant klik *Tandai siap* (picu notifikasi) |
| `picked_up_at` | `TIMESTAMP` | `NULL` | Waktu verifikasi kode ambil selesai |
| `cancelled_at` | `TIMESTAMP` | `NULL` | Waktu dibatalkan (jika parsial/penuh) |
| `cancel_reason` | `VARCHAR(255)` | `NULL` | Alasan pembatalan (mis. *Bahan ayam habis mendadak*) |
| `created_at` | `TIMESTAMP` | `NULL` | |
| `updated_at` | `TIMESTAMP` | `NULL` | |

**Index:**
- `UNIQUE uq_tenant_order_per_master (order_id, tenant_id)` — 1 master order hanya punya maks 1 sub-order per stan.
- `INDEX idx_kds_active (tenant_id, status, created_at)` — query KDS dan kalkulasi antrean ETA sangat cepat.

---

### 2.7 `tenant_order_items`
Detail baris menu dalam sebuah `tenant_orders`. Menyimpan **snapshot nama dan harga** pada saat transaksi agar perubahan harga menu di masa depan tidak mengubah nota historis.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Primary key |
| `tenant_order_id` | `BIGINT UNSIGNED` | `NOT NULL, FK -> tenant_orders.id ON DELETE CASCADE` | Sub-order induk |
| `menu_id` | `BIGINT UNSIGNED` | `NOT NULL, FK -> menus.id` | Referensi ke katalog menu |
| `menu_name_snapshot` | `VARCHAR(120)` | `NOT NULL` | Nama menu saat dipesan |
| `unit_price_snapshot` | `BIGINT UNSIGNED` | `NOT NULL` | Harga satuan saat dipesan (IDR) |
| `quantity` | `INT UNSIGNED` | `NOT NULL` | Jumlah dipesan (`>= 1`) |
| `line_total` | `BIGINT UNSIGNED` | `NOT NULL` | `unit_price_snapshot * quantity` |
| `notes` | `VARCHAR(200)` | `NULL` | Catatan opsional pembeli (mis. *pedas sedang*) |
| `created_at` | `TIMESTAMP` | `NULL` | |
| `updated_at` | `TIMESTAMP` | `NULL` | |

---

### 2.8 `payments`
Mencatat tagihan QRIS tunggal, payload QR, batas waktu bayar, dan jejak webhook dari Payment Gateway (`PBI-07`).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Primary key |
| `order_id` | `BIGINT UNSIGNED` | `NOT NULL, FK -> orders.id` | Master order yang dibayar |
| `gateway` | `ENUM('simulated_qris','midtrans','xendit')` | `NOT NULL, DEFAULT 'simulated_qris'` | Adapter gateway yang dipakai |
| `external_reference` | `VARCHAR(100)` | `NOT NULL, UNIQUE` | ID transaksi dari gateway / simulator |
| `qris_payload` | `TEXT` | `NOT NULL` | String QRIS EMVCo / payload untuk dirender jadi QR Code |
| `amount` | `BIGINT UNSIGNED` | `NOT NULL` | Nominal tagihan QRIS (harus sama dengan `orders.total_amount`) |
| `status` | `ENUM('pending','paid','expired','failed')` | `NOT NULL, DEFAULT 'pending', INDEX` | Status transaksi pembayaran |
| `expires_at` | `TIMESTAMP` | `NOT NULL, INDEX` | Batas waktu pembayaran (default `+10 menit`) |
| `paid_at` | `TIMESTAMP` | `NULL` | Timestamp konfirmasi lunas dari webhook |
| `raw_webhook_payload` | `JSON` | `NULL` | Payload mentah webhook untuk audit & debugging |
| `created_at` | `TIMESTAMP` | `NULL` | |
| `updated_at` | `TIMESTAMP` | `NULL` | |

---

### 2.9 `tenant_wallet_ledgers`
Buku besar keuangan **append-only (immutable)** untuk escrow, split payment, refund, dan pencairan dana tiap tenant (`PBI-08`, `PBI-16`, `PBI-18`).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Primary key |
| `tenant_id` | `BIGINT UNSIGNED` | `NOT NULL, FK -> tenants.id` | Stan pemilik buku besar |
| `tenant_order_id` | `BIGINT UNSIGNED` | `NULL, FK -> tenant_orders.id` | Terisi jika terkait penjualan/refund |
| `settlement_id` | `BIGINT UNSIGNED` | `NULL, FK -> settlements.id` | Terisi jika terkait pencairan dana |
| `refund_id` | `BIGINT UNSIGNED` | `NULL, FK -> refunds.id` | Terisi jika terkait pengembalian dana |
| `entry_type` | `ENUM('escrow_credit','commission_debit','refund_debit','settlement_payout')` | `NOT NULL` | Jenis mutasi saldo |
| `amount` | `BIGINT` | `NOT NULL` | Positif (`+`) untuk kredit, negatif (`-`) untuk debit |
| `balance_after` | `BIGINT` | `NOT NULL` | Snapshot saldo `tenants.current_balance` setelah mutasi |
| `description` | `VARCHAR(255)` | `NOT NULL` | Uraian transaksi (mis. `Split order ES-254`) |
| `created_at` | `TIMESTAMP` | `NOT NULL` | Waktu pembukuan (tidak boleh di-update/delete) |

**Index:** `INDEX idx_ledger_tenant_date (tenant_id, created_at)`.

---

### 2.10 `settlements`
Mencatat rekap dan status pencairan dana (*settlement*) dari rekening escrow EatSy ke rekening masing-masing tenant (`PBI-16`).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Primary key |
| `tenant_id` | `BIGINT UNSIGNED` | `NOT NULL, FK -> tenants.id` | Stan penerima dana |
| `settlement_code` | `VARCHAR(30)` | `NOT NULL, UNIQUE` | Kode pencairan (mis. `STL-20261229-01`) |
| `period_start` | `DATE` | `NOT NULL` | Tanggal awal periode penjualan |
| `period_end` | `DATE` | `NOT NULL` | Tanggal akhir periode penjualan |
| `gross_amount` | `BIGINT UNSIGNED` | `NOT NULL` | Total omzet kotor pada periode |
| `commission_amount` | `BIGINT UNSIGNED` | `NOT NULL, DEFAULT 0` | Total potongan komisi |
| `refund_deduction_amount` | `BIGINT UNSIGNED` | `NOT NULL, DEFAULT 0` | Total potongan refund pada periode |
| `net_payout_amount` | `BIGINT UNSIGNED` | `NOT NULL` | Nominal bersih yang ditransfer ke tenant |
| `status` | `ENUM('pending','processing','paid','failed')` | `NOT NULL, DEFAULT 'pending', INDEX` | Status pencairan |
| `proof_reference` | `VARCHAR(255)` | `NULL` | Nomor referensi / path bukti transfer bank |
| `approved_by` | `BIGINT UNSIGNED` | `NULL, FK -> users.id` | Admin pengelola kantin yang menyetujui |
| `paid_at` | `TIMESTAMP` | `NULL` | Timestamp pencairan selesai |
| `created_at` | `TIMESTAMP` | `NULL` | |
| `updated_at` | `TIMESTAMP` | `NULL` | |

---

### 2.11 `refunds`
Mencatat pengajuan dan proses pembatalan / pengembalian dana parsial per stan (`PBI-18`).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Primary key |
| `order_id` | `BIGINT UNSIGNED` | `NOT NULL, FK -> orders.id` | Master order terkait |
| `tenant_order_id` | `BIGINT UNSIGNED` | `NOT NULL, UNIQUE, FK -> tenant_orders.id` | Sub-order stan yang dibatalkan |
| `requested_by_user_id` | `BIGINT UNSIGNED` | `NOT NULL, FK -> users.id` | Mahasiswa atau Tenant yang mengajukan |
| `approved_by_user_id` | `BIGINT UNSIGNED` | `NULL, FK -> users.id` | Admin/Tenant yang menyetujui |
| `amount` | `BIGINT UNSIGNED` | `NOT NULL` | Nominal refund (sebesar `tenant_orders.subtotal_amount`) |
| `reason` | `VARCHAR(255)` | `NOT NULL` | Alasan pembatalan |
| `status` | `ENUM('requested','approved','processed','rejected')` | `NOT NULL, DEFAULT 'requested', INDEX` | Status siklus refund |
| `processed_at` | `TIMESTAMP` | `NULL` | Waktu dana selesai dikembalikan |
| `created_at` | `TIMESTAMP` | `NULL` | |
| `updated_at` | `TIMESTAMP` | `NULL` | |

---

### 2.12 `stock_movements`
Log audit setiap pengurangan, pengembalian, maupun restock manual stok menu (`PBI-03`, `PBI-06`).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Primary key |
| `menu_id` | `BIGINT UNSIGNED` | `NOT NULL, FK -> menus.id` | Menu yang stoknya berubah |
| `tenant_order_id` | `BIGINT UNSIGNED` | `NULL, FK -> tenant_orders.id` | Terisi jika perubahan berasal dari pesanan |
| `actor_user_id` | `BIGINT UNSIGNED` | `NULL, FK -> users.id` | Pengguna pemicu (`NULL` jika sistem/expiry job) |
| `change_qty` | `INT` | `NOT NULL` | Perubahan stok (`-2`, `+10`, dll.) |
| `stock_before` | `INT UNSIGNED` | `NOT NULL` | Stok sebelum mutasi |
| `stock_after` | `INT UNSIGNED` | `NOT NULL` | Stok sesudah mutasi |
| `reason` | `ENUM('order_reserved','order_expired','order_cancelled','manual_restock','manual_adjust')` | `NOT NULL` | Penyebab mutasi |
| `created_at` | `TIMESTAMP` | `NOT NULL` | |

**Index:** `INDEX idx_stock_menu_date (menu_id, created_at)`.

---

### 2.13 Tabel Sistem Bawaan Laravel
- `personal_access_tokens` — Token autentikasi Laravel Sanctum.
- `notifications` — Riwayat notifikasi pesanan siap ambil / refund per pengguna.
- `jobs` & `failed_jobs` — Antrean background job (`ExpireUnpaidOrderJob`, broadcast fallback).

---

## 3. Aturan Integritas & Konsistensi Data

1. **Snapshot Harga & Nama:** `tenant_order_items` selalu menyalin `name` dan `price` dari `menus` saat checkout; laporan keuangan tidak boleh melakukan `JOIN` ke `menus.price` saat menghitung omzet masa lalu.
2. **Buku Besar Immutable:** Baris di `tenant_wallet_ledgers` **tidak pernah di-`UPDATE` atau di-`DELETE`**. Koreksi selalu dilakukan dengan menyisipkan baris jurnal baru (mis. `refund_debit`).
3. **Konsistensi Saldo Tenant:** Setiap pembaruan `tenants.current_balance` wajib mengunci baris tenant (`SELECT ... FOR UPDATE`) di dalam `DB::transaction()` dan menyisipkan baris `tenant_wallet_ledgers` secara bersamaan.
4. **Cegah Deadlock Stok:** Saat checkout memuat beberapa menu sekaligus, backend wajib mengurutkan `menu_id` secara menaik (`orderBy('id')`) sebelum menjalankan `lockForUpdate()`.
5. **Data Seeder Awal (Konsisten dengan Prototipe):**
   - **Admin:** `admin@eatsy.id`
   - **Mahasiswa:** `mhs1` (`24410100001`), `mhs2` (`24410100002`), `mhs3` (`24410100003`)
   - **Tenant:** `Dapur Bu Rini` (`rini@tenant.com`), `Kedai Pak Djo` (`djo@tenant.com`), `Seger Bar` (`sari@tenant.com`)
   - **Kategori:** `Makanan berat`, `Minuman`, `Camilan`
   - **Menu:** 6 menu awal prototipe terhubung ke `category_id` yang sesuai.
