# Product Requirements Document (PRD) — EatSy

> **Versi:** 1.0  
> **Tanggal:** 29 Desember 2026  
> **Proyek:** EatSy — Multi-Merchant Self-Order & Pre-Order System (Web-QR / PWA)  
> **Institusi:** S1 Sistem Informasi – Universitas Dinamika (Proyek UAS Technopreneurship)  
> **Tagline:** *Scan. Bayar. Santap. — Jam istirahat itu buat makan, bukan antre.*

---

## 1. Ringkasan Eksekutif & Latar Belakang Masalah

### 1.1 One-Sentence Pitch
EatSy adalah sistem *pre-order* dan *self-order* berbasis **Web-QR / PWA** yang memungkinkan mahasiswa memesan makanan dan minuman dari banyak stan kantin sekaligus dan membayar satu kali lewat **QRIS**, sementara tenant menerima pesanan otomatis di layar dapur (*Kitchen Display System* / KDS), sehingga waktu istirahat kuliah yang singkat (30–45 menit) tidak habis untuk mengantre.

### 1.2 Problem Statement (Berdasarkan Riset Mission 1)
Berdasarkan wawancara terhadap **16 responden** di Universitas Dinamika:
- **100%** responden melihat antrean panjang saat jam istirahat.
- **81,25%** responden rutin membeli makanan di kantin kampus.
- **75%** (12 dari 16 responden) memilih pindah stan atau **batal membeli** saat antrean panjang.
- Jeda istirahat kuliah hanya **30–45 menit**, sehingga mahasiswa cemas terlambat masuk kelas.

**Akar masalah di dua sisi:**
- **Sisi Pembeli (Mahasiswa):** Harus antre berulang di tiap stan (mis. stan makanan dan stan minuman terpisah), harga dan sisa stok tidak terlihat sebelum mengantre, serta pembayaran terpisah-pisah.
- **Sisi Mitra (Tenant Kantin):** Dapur kewalahan saat jam puncak, rawan salah catat (antre manual / chat WhatsApp), dan kehilangan omzet karena pembeli batal mengantre.

### 1.3 Celah Kompetitor & Unique Value Proposition (UVP)
Kompetitor saat ini (POS per tenant seperti Moka/Majoo/Olsera, aplikasi pesan-antar seperti GoFood/GrabFood/ShopeeFood dengan komisi 15–30%, atau chat WA manual) belum menggabungkan **tiga nilai inti sekaligus**:
1. **Akses tanpa instal** (Web-QR di meja kantin & tautan *pre-order* dari kelas via PWA).
2. **Satu keranjang & satu pembayaran QRIS untuk banyak stan** (*single checkout* dengan *escrow* & *split payment* otomatis).
3. **KDS dapur *real-time* + pelacakan status & notifikasi siap ambil** bagi pembeli.

---

## 2. Tujuan Produk & Metrik Keberhasilan

### 2.1 Product Goal
Mahasiswa Universitas Dinamika dapat memesan makanan dan minuman dari beberapa stan kantin sekaligus melalui Web-QR atau PWA dan membayar satu kali dengan QRIS, sementara tenant menerima pesanan otomatis di layar dapur (KDS) dan memperbarui statusnya secara *real-time*.

### 2.2 Target Validasi Awal (Pilot)
Uji coba pada **3–5 tenant** di kantin Universitas Dinamika (target awal SOM **±500–1.000 mahasiswa**) untuk membuktikan dua hipotesis MVP:
1. Mahasiswa mau memesan makanan/minuman lewat EatSy.
2. Tenant mau menerima dan memproses pesanan lewat layar dapur (KDS).

### 2.3 Key Performance Indicators (KPI)
| Kategori | Metrik | Target Pilot / UAS |
| :--- | :--- | :--- |
| **Adopsi Pembeli** | Waktu dari buka tautan/QR hingga checkout selesai | < 2 menit |
| **Efisiensi Transaksi** | Transaksi multi-stan dalam 1 kali bayar QRIS | ≥ 30% dari total pesanan |
| **Reliabilitas KDS** | Latensi pesanan lunas masuk ke layar KDS tenant | < 2 detik (*real-time*) |
| **Akurasi Stok** | Kasus *overselling* (pesan menu stok 0) | 0 kasus (terkunci atomik di DB) |
| **Kesiapan Uji Pilot** | Pengujian kegunaan (PBI-15) | Minimal 5 mahasiswa & 3 tenant |

---

## 3. Scrum Team & Target Pengguna

### 3.1 Tim Pengembang (Scrum Guide 2020)
| Akuntabilitas Scrum | Nama & NIM | Peran Pitch Deck | Fokus Kontribusi |
| :--- | :--- | :--- | :--- |
| **Product Owner** | Michael Christopher (24410100007) | CEO (Hustler) | Product Goal, prioritas backlog, kemitraan tenant & pengelola kantin |
| **Scrum Master** | Novian Ardi Zulfikar (24410100013) | Product Manager (Hipster) | Fasilitasi Scrum, riset pengguna, UX flow, uji kegunaan (PBI-15) |
| **Developer** | Frederick Ricky Lontaan (24410100022) | CTO (Hacker) | Backend Laravel, DB multi-tenant, QRIS & split payment, KDS, refund |
| **Developer** | Fawwaz Fayyaz Putra Syahyoan (24410100032) | Front-End Developer (Hacker) | Frontend React PWA, katalog, keranjang, checkout UI, status tracker |
| **Developer** | Christian Giovanni Andreas (24410100006) | UI/UX Designer (Hipster) | Desain UI, design tokens, aset visual, UI KDS |
| **Developer** | Linggar Alif Adenio (24410100043) | Finance & Marketing (Hustler) | Skema harga/komisi, rekonsiliasi saldo & settlement tenant |

### 3.2 Persona & Peran Pengguna Sistem (`Role`)
1. **Mahasiswa (`student`) — Utama:** Mis. *Yani (20 th, S1 SI semester 4)*, makan di kantin hampir setiap hari kuliah. Membutuhkan pemesanan cepat (di tempat maupun dari kelas), transparansi stok & estimasi waktu, dan 1× bayar.
2. **Pemilik Stan / Tenant (`tenant_owner`) — Utama:** Mis. *Budi (45 th, buka 08.00–16.00)*. Membutuhkan tampilan KDS sederhana, suara penanda order baru, tombol status 1-ketuk, pengelolaan stok cepat, dan laporan saldo/pencairan yang jelas.
3. **Pengelola Kantin (`admin`) — Operasional:** Bertanggung jawab mendaftarkan/mengaktifkan akun stan tenant, memantau ringkasan transaksi berjalan, menyetujui pencairan (*settlement*), dan mengawasi status *refund*.
4. **Dosen & Staf (Segmen Sekunder):** Dapat menggunakan alur akun pembeli yang sama (pesan di luar jam padat atau terjadwal).

---

## 4. Ruang Lingkup Proyek (Sprint 1–4 · 133 Story Points)

### 4.1 In-Scope (Mencakup Seluruh PBI-01 s.d. PBI-18)
Ruang lingkup teknis mencakup **seluruh 4 Sprint (16 PBI fitur teknis)** serta dokumentasi dukungan untuk **2 PBI validasi bisnis**:

| Sprint | Minggu | Fokus Utama | Item PBI | Total Poin |
| :--- | :--- | :--- | :--- | :---: |
| **Sprint 1** | 1–2 | Akses PWA, katalog multi-stan, kelola menu tenant, keranjang multi-stan, validasi tenant | PBI-01, PBI-02, PBI-03, PBI-04, PBI-05* | 28 |
| **Sprint 2** | 3–4 | Stok *real-time*, single checkout QRIS, escrow & split saldo, KDS + suara, update status KDS | PBI-06, PBI-07, PBI-08, PBI-09, PBI-10 | 42 |
| **Sprint 3** | 5–6 | Pelacakan status & notifikasi browser, pre-order kelas, kode unik ambil, panel admin, uji pilot | PBI-11, PBI-12, PBI-13, PBI-14, PBI-15* | 34 |
| **Sprint 4** | 7–8 | Rekap penjualan harian & settlement tenant, estimasi waktu siap saji dinamis, pembatalan/refund parsial | PBI-16, PBI-17, PBI-18 | 29 |

*\*PBI-05 dan PBI-15 adalah item validasi lapangan/non-kode yang menjadi dasar parameter bisnis (komisi, SOP refund, hasil UAT).*

### 4.2 Out-of-Scope (Fase Pasca-UAS / Ekspansi)
- Aplikasi mobile native (Android APK / iOS App Store) — cukup PWA installable.
- Layanan pengantaran oleh kurir (*delivery* ke gedung/luar kampus).
- Integrasi kasir fisik (*thermal printer* Bluetooth / mesin EDC).
- Multi-kampus (*tenant* di luar Universitas Dinamika) — struktur DB tetap disiapkan agar mudah diperluas.
- Pencairan dana otomatis (*disbursement API*) ke bank tenant — pada tahap ini pencairan dicatat & diverifikasi manual oleh Admin dengan status *settlement* yang transparan.

---

## 5. Spesifikasi Kebutuhan Fungsional (Functional Requirements)

### Modul A — Akses Web-QR / PWA & Autentikasi (`PBI-01`)
- **FR-A1 (PWA Installable):** Aplikasi menyediakan `manifest.webmanifest`, service worker, dan ikon PWA sehingga dapat dibuka cepat di browser HP dan ditambahkan ke *Home Screen* tanpa instalasi dari App Store/Play Store.
- **FR-A2 (Akses Cepat QR & Tautan):** Pembeli dapat langsung melihat katalog menu melalui URL scan QR meja (`/canteen?table=XX`) atau tautan *pre-order* kelas (`/preorder`) tanpa hambatan, lalu masuk/verifikasi identitas (NIM / Akun Mahasiswa) saat hendak checkout atau lewat menu profil.
- **FR-A3 (Autentikasi Berbasis Peran):** Sistem mendukung login dan registrasi mahasiswa (`NIM` / `email` + kata sandi), login pemilik tenant (`email` + kata sandi), dan login admin pengelola kantin. Mendukung ganti kata sandi dan logout yang mencabut token sesi.

### Modul B — Katalog Multi-Stan & Stok Real-Time (`PBI-02`, `PBI-06`)
- **FR-B1 (Katalog Terpadu):** Menampilkan seluruh menu aktif dari semua stan yang buka dalam satu layar dengan foto, nama menu, nama stan, harga (IDR), estimasi waktu masak, tag, dan indikator sisa stok (`porsi`/`gelas`).
- **FR-B2 (Pencarian & Filter):** Pembeli dapat mencari berdasarkan nama menu atau nama stan, memfilter per stan (kartu horizontal), dan memfilter berdasarkan kategori menu resmi (`Semua`, `Makanan berat`, `Minuman`, `Camilan`).
- **FR-B3 (Stok Real-Time & Anti-Overselling):** Perubahan stok oleh tenant atau transaksi pembeli lain langsung memperbarui katalog pembeli tanpa *reload* halaman (melalui WebSocket / *real-time event*). Menu dengan `stock = 0` otomatis terkunci (grayscale, badge `"Habis"`, tombol tambah nonaktif) dan ditolak di backend jika tetap dicoba dipesan.

### Modul C — Keranjang Multi-Stan & Estimasi Waktu Dinamis (`PBI-04`, `PBI-17`)
- **FR-C1 (Pengelompokan per Stan):** Keranjang mengelompokkan item berdasarkan stan tenant masing-masing, menampilkan **subtotal per stan**, total biaya layanan platform, dan **total keseluruhan**.
- **FR-C2 (Validasi Stok di Keranjang):** Kuantitas item di keranjang tidak boleh melebihi stok *real-time*; jika stok menyusut saat item ada di keranjang, sistem memberi peringatan dan menyesuaikan batas maksimum.
- **FR-C3 (Estimasi Waktu Siap Saji — PBI-17):** Sebelum membayar, keranjang & halaman checkout menampilkan estimasi waktu siap per stan dan estimasi keseluruhan yang dihitung dari: `default_prep_minutes` menu/tenant + faktor beban antrean pesanan aktif (`Diterima` + `Dimasak`) di KDS tenant tersebut.

### Modul D — Single Checkout QRIS, Pre-Order & Kode Unik (`PBI-07`, `PBI-12`, `PBI-13`)
- **FR-D1 (Mode Pengambilan — PBI-12):** Pembeli memilih antara **"Sesegera mungkin" (Self-Order)** atau **"Jadwalkan" (Pre-Order dari kelas)** dengan slot waktu dalam jam operasional kantin (mis. 08.00–16.00) dan minimal jeda persiapan dari waktu sekarang.
- **FR-D2 (Single Checkout QRIS — PBI-07):** Satu transaksi checkout menghasilkan **1 kode QRIS dinamis** untuk total gabungan lintas stan lengkap dengan *countdown timer* kedaluwarsa (default 10 menit).
- **FR-D3 (Payment Adapter & Simulasi Webhook):** Sistem menggunakan antarmuka *Payment Gateway Adapter*. Secara default menjalankan **Simulasi QRIS Dinamis + Webhook Lokal** (tersedia tombol simulasi *"Bayar Berhasil"* dan *"Simulasi Gagal/Expired"* pada lingkungan demo UAS) yang memanggil endpoint webhook dengan validasi *signature*, sehingga siap diganti ke Midtrans/Xendit tanpa mengubah alur bisnis inti.
- **FR-D4 (Handling Gagal/Kedaluwarsa):** Jika pembayaran gagal atau melewati batas waktu, status pesanan menjadi `expired`/`failed` dan reservasi stok otomatis dikembalikan (*restock*).
- **FR-D5 (Kode Unik Pengambilan — PBI-13):** Setelah lunas, sistem menerbitkan **Kode Pengambilan Unik** (mis. `ES-254` per transaksi/sub-order dengan tampilan jelas per stan) yang tampil pada bukti pesanan pembeli dan diverifikasi oleh tenant di KDS saat penyerahan makanan.

### Modul E — Escrow & Split Payment Otomatis (`PBI-08`)
- **FR-E1 (Escrow & Pemecahan Nominal):** Saat webhook QRIS mengonfirmasi status `paid`, sistem secara atomik memecah `orders` (master) menjadi `tenant_orders` (sub-order per stan) dan mencatat entri buku besar (`tenant_wallet_ledgers`):
  - Nominal kotor per stan (`subtotal_amount`).
  - Potongan komisi/biaya platform sesuai aturan tenant (`commission_amount`).
  - Nominal bersih hak tenant (`net_tenant_amount`) dikreditkan ke saldo tertahan/tersedia tenant (`current_balance`).
- **FR-E2 (Akurasi Pembukuan):** Semua perhitungan menggunakan bilangan bulat Rupiah (`BIGINT`), tidak pernah menggunakan *floating point*, dan setiap perubahan saldo tercatat secara *append-only* (immutable ledger).

### Modul F — Kelola Menu & Stok Tenant (`PBI-03`)
- **FR-F1 (CRUD Menu Mandiri):** Pemilik tenant hanya dapat mengelola menu milik stannya sendiri: tambah menu (nama, kategori, harga, stok awal, estimasi waktu masak, foto opsional), ubah detail menu, atur stok cepat (`+5`, `+10`, `+20`, atau input manual), toggle **Aktif/Nonaktif** (menyembunyikan menu sementara tanpa menghapus), dan hapus menu (*soft delete*).
- **FR-F2 (Sinkronisasi Instan):** Setiap perubahan harga, stok, atau status aktif langsung dipancarkan ke katalog pembeli dan dicatat di riwayat perubahan stok (`stock_movements`).

### Modul G — Kitchen Display System (KDS) Tenant (`PBI-09`, `PBI-10`, `PBI-13`)
- **FR-G1 (Tampilan Pesanan Real-Time + Suara — PBI-09):** Pesanan yang sudah berstatus `paid` masuk otomatis ke layar KDS khusus stan terkait secara *real-time*, disertai **notifikasi suara** (*audio chime* yang dapat di-mute/unmute setelah interaksi awal browser) dan sorotan visual untuk pesanan baru.
- **FR-G2 (Alur Status Dapur — PBI-10):** Tenant memperbarui status sub-order secara berurutan: `Diterima` → `Dimasak` → `Siap diambil` → `Sudah diambil`.
- **FR-G3 (Verifikasi Kode Pengambilan — PBI-13):** Sebelum menandai pesanan sebagai `Sudah diambil`, layar KDS menampilkan/memverifikasi kode pengambilan mahasiswa agar pesanan tidak tertukar.
- **FR-G4 (Responsif untuk Tablet/Desktop):** Layar KDS menampilkan layout grid multi-kolom pada layar tablet/desktop dan kartu ringkas pada layar ponsel.

### Modul H — Pelacakan Status & Notifikasi Browser (`PBI-11`)
- **FR-H1 (Status Tracker per Stan):** Pembeli melihat status pesanan gabungan sekaligus rincian status **masing-masing stan** secara *real-time* (beserta kode pengambilan dan estimasi siap).
- **FR-H2 (Notifikasi Browser):** Saat status sub-order salah satu stan berubah menjadi `Siap diambil`, sistem memicu **Web Notification API** (dengan fallback *in-app toast banner* + suara jika izin notifikasi browser ditolak/iOS non-PWA).

### Modul I — Pembatalan & Refund Parsial (`PBI-18`)
- **FR-I1 (Pembatalan per Stan):** Jika salah satu stan kehabisan bahan mendadak (atau sebelum pesanan masuk tahap `Dimasak`), mahasiswa dapat mengajukan pembatalan parsial khusus stan tersebut — atau tenant dapat menolak/membatalkan sub-order stannya — tanpa membatalkan pesanan di stan lain dalam transaksi yang sama.
- **FR-I2 (Pencatatan Refund & Koreksi Ledger):** Pembatalan parsial otomatis mengembalikan stok menu terkait, membuat catatan `refunds` (`requested` → `approved` → `processed`), mendebit saldo tenant terkait (`refund_debit`), dan menampilkan status pengembalian dana secara transparan ke pembeli dan admin.

### Modul J — Riwayat, Rekap Penjualan Harian & Settlement Tenant (`PBI-16`)
- **FR-J1 (Riwayat Pesanan):** Pembeli melihat riwayat pesanan selesai & dibatalkan beserta rincian item dan bukti transaksi. Tenant melihat riwayat pesanan stannya.
- **FR-J2 (Rekap Penjualan Harian):** Dashboard keuangan tenant menampilkan ringkasan omzet harian/rentang tanggal, jumlah porsi terjual, potongan komisi, dan pendapatan bersih.
- **FR-J3 (Rincian Settlement):** Tenant dapat melihat saldo berjalan serta riwayat pencairan dana (*settlement*) ke rekening stan (`pending`, `processing`, `paid`) lengkap dengan referensi bukti transfer untuk rekonsiliasi.

### Modul K — Panel Admin Pengelola Kantin (`PBI-14`)
- **FR-K1 (Manajemen Tenant):** Admin dapat mendaftarkan stan tenant baru beserta akun pemiliknya, mengubah tarif komisi/status buka, dan mengaktifkan/menonaktifkan stan.
- **FR-K2 (Monitoring Operasional):** Admin melihat ringkasan transaksi berjalan lintas stan (jumlah order aktif, total GMV hari ini, total biaya layanan/komisi), mengelola pengajuan *refund*, serta membuat/memperbarui status *settlement* ke tenant.

---

## 6. Kebutuhan Non-Fungsional (Non-Functional Requirements)

| Dimensi | Spesifikasi Teknis |
| :--- | :--- |
| **Performa Web-QR** | First Contentful Paint < 2 detik di jaringan 4G; aset gambar menu dikompresi ke WebP (< 150 KB/gambar). |
| **Real-Time** | Update stok, pesanan masuk KDS, dan perubahan status diterima klien dalam < 2 detik via WebSocket (Laravel Reverb) dengan *fallback* polling otomatis. |
| **Integritas Transaksi** | Pengurangan stok, split payment, dan refund wajib dijalankan dalam `DB::transaction()` dengan *pessimistic locking* (`SELECT ... FOR UPDATE`) serta *idempotency key* untuk mencegah *double-charge* / *race condition*. |
| **Keamanan** | Autentikasi token via Laravel Sanctum, *Role-Based Access Control* (RBAC) & ownership policy pada setiap endpoint, validasi input ketat, verifikasi HMAC signature pada webhook pembayaran, dan perhitungan harga 100% di sisi server. |
| **Kompatibilitas Perangkat** | Mobile browser Android (Chrome) & iOS (Safari) untuk pembeli; Tablet (landscape) & Desktop browser untuk KDS tenant dan Panel Admin. |
| **Ketersediaan & Audit** | Seluruh mutasi stok (`stock_movements`) dan mutasi keuangan (`tenant_wallet_ledgers`) tercatat lengkap untuk kebutuhan audit & rekonsiliasi. |

---

## 7. Definition of Done (DoD)
Sesuai [Product Backlog EatSy.pdf](file:///c:/laragon/www/eatsy/docs/Product%20Backlog%20EatSy.pdf), setiap *Product Backlog Item* dinyatakan selesai apabila:
1. Seluruh *acceptance criteria* pada PBI terpenuhi dan terverifikasi.
2. Kode program telah melalui *code review*, mematuhi standar di [RULES.md](file:///c:/laragon/www/eatsy/docs/RULES.md), terintegrasi penuh dengan modul lain, dan bebas dari *bug* kritis.
3. Antarmuka dan fungsi telah diuji pada perangkat ponsel pembeli (Android & iOS) serta perangkat layar dapur (KDS) tenant.
4. Fitur atau hasil validasi dapat digunakan langsung oleh pengguna akhir sesuai standar kualitas Scrum Team.
