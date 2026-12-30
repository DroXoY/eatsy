# Coding Rules & Engineering Standards — EatSy

> Dokumen ini menjadi aturan wajib bagi seluruh tim pengembang dan asisten AI saat menulis, merefaktor, maupun meninjau kode pada repositori **EatSy** (Laravel 11/12 API + MySQL + React 19 TypeScript PWA).

---

## 1. Prinsip Desain & Arsitektur Kode (SOLID)

Seluruh modul backend (PHP) maupun frontend (TypeScript) wajib mematuhi lima prinsip **SOLID**:

### 1.1 Single Responsibility Principle (SRP)
Setiap class, fungsi, dan komponen React hanya boleh memiliki **satu alasan untuk berubah**.
- **Backend:**
  - *Controller* hanya bertugas menerima request, memanggil Service/Action, dan mengembalikan API Resource. **Dilarang** menaruh query SQL kompleks, kalkulasi split payment, atau validasi panjang di Controller.
  - Pisahkan tanggung jawab bisnis ke Service terfokus: `CheckoutService`, `StockService`, `SplitPaymentService`, `EtaCalculatorService`, `KdsOrderService`, `RefundService`, `SettlementService`.
- **Frontend:**
  - **Dilarang** menumpuk seluruh halaman dan state ke dalam satu file seperti [src/App.tsx](file:///c:/laragon/www/eatsy/src/App.tsx) pada prototipe awal.
  - Pisahkan komponen presentasional (*UI murni*) dari logika bisnis/fetching (*custom hooks* seperti `useCatalog`, `useKdsOrders`, `useOrderNotifications`).
  - Batas ideal satu file komponen React adalah **≤ 200 baris**; jika lebih, pecah menjadi sub-komponen.

### 1.2 Open/Closed Principle (OCP)
Modul harus terbuka untuk perluasan (*extension*), tetapi tertutup untuk modifikasi (*modification*) kode inti.
- **Contoh Nyata (Payment QRIS — PBI-07):** `CheckoutService` tidak boleh memiliki `if ($gateway === 'midtrans') ... elseif ($gateway === 'simulated') ...`. Sebagai gantinya, buat implementasi baru dari `PaymentGatewayInterface` (`SimulatedQrisGateway`, `MidtransQrisGateway`, `XenditQrisGateway`) dan daftarkan lewat Service Provider.
- **Contoh Nyata (Status Transitions):** Definisikan transisi status KDS di dalam backed PHP `Enum` (`TenantOrderStatus::canTransitionTo(...)`) agar aturan transisi terpusat dan mudah diperluas.

### 1.3 Liskov Substitution Principle (LSP)
Setiap implementasi interface/subkelas harus dapat menggantikan kontrak induknya tanpa memecahkan perilaku pemanggil.
- `SimulatedQrisGateway` dan `MidtransQrisGateway` wajib mengembalikan DTO `QrisChargeResult` dengan struktur identik (`externalReference`, `qrisPayload`, `expiresAt`) serta melempar domain exception yang sama (`PaymentGatewayException`) saat gagal.

### 1.4 Interface Segregation Principle (ISP)
Jangan membuat interface raksasa yang memaksa klien mengimplementasikan metode yang tidak dibutuhkan.
- Pisahkan kontrak kecil dan spesifik, misalnya `QrisChargeGatewayInterface` (membuat tagihan & verifikasi webhook) terpisah dari `DisbursementGatewayInterface` (jika nanti ditambahkan pencairan otomatis).
- Pada React, kirim props spesifik yang benar-benar dipakai komponen (mis. `{ item, quantity, onAdd, onRemove }`), bukan mengirim seluruh objek state global atau keseluruhan store.

### 1.5 Dependency Inversion Principle (DIP)
Modul level tinggi (logika bisnis) tidak boleh bergantung langsung pada detail implementasi level rendah; keduanya harus bergantung pada abstraksi.
- **Backend:** Inject interface melalui *constructor* (`public function __construct(private readonly PaymentGatewayInterface $paymentGateway)`), biarkan Laravel IoC Container yang melakukan *binding* di `AppServiceProvider`.
- **Frontend:** Komponen UI tidak memanggil `fetch()`/`axios` secara langsung; gunakan lapisan modul API (`src/services/*Api.ts`) dan TanStack Query hooks sehingga mudah di-mock saat unit testing.

---

## 2. Clean Code & Prinsip Umum

- **DRY (Don't Repeat Yourself):** Utilitas seperti format Rupiah (`formatRupiah`), format waktu lokal, pemetaan badge status, dan helper validasi stok wajib berada di satu tempat (`src/shared/utils/`).
- **KISS & YAGNI:** Hindari *over-engineering* di luar kebutuhan Sprint 1–4. Jangan tambahkan abstraksi/library baru bila fitur bawaan Laravel/React sudah mencukupi.
- **Early Return / Guard Clauses:** Hindari nested `if/else` lebih dari 2 tingkat; tangani kondisi error atau *edge case* lebih awal.
- **No Magic Strings / Magic Numbers:**
  - **Backend:** Wajib gunakan PHP 8.1+ Backed `Enum` (`UserRole`, `TenantOrderStatus`, `PaymentStatus`, `LedgerEntryType`, `RefundStatus`) dan konstanta konfigurasi (`config/eatsy.php` untuk biaya layanan Rp1.000, batas waktu QRIS 10 menit, dll.).
  - **Frontend:** Gunakan TypeScript `as const` / union types terpusat di `src/shared/types/`.

---

## 3. Aturan Implementasi Backend (Laravel 11/12 + PHP 8.3+)

1. **Strict Typing & Formatting:**
   - Wajib deklarasikan `declare(strict_types=1);` di setiap file PHP.
   - Ikuti standar **PSR-12** dan jalankan `./vendor/bin/pint` sebelum commit.
   - Seluruh parameter dan *return type* metode wajib diberi tipe eksplisit (hindari `mixed` kecuali untuk raw JSON).
2. **Alur Request Standar:**
   ```text
   Route -> Middleware (Auth/Role) -> FormRequest -> Controller (Thin) -> Policy -> Service -> Model/DB -> API Resource
   ```
3. **Transaksi & Locking Wajib:**
   - Setiap operasi yang menyentuh **stok menu**, **pembayaran / split payment**, **saldo tenant**, atau **refund** wajib dibungkus `DB::transaction()`.
   - Wajib gunakan `->lockForUpdate()` saat membaca stok menu (urutkan `orderBy('id')`) dan saat memperbarui `tenants.current_balance`.
   - Event WebSocket (`broadcast(...)`) dan Job antrean hanya boleh dipancarkan **setelah transaksi commit** (`DB::afterCommit(...)` atau `$afterCommit = true` pada Event/Job) agar klien tidak menerima notifikasi dari transaksi yang ter-rollback.
4. **Otorisasi Multi-Tenant (Zero Trust):**
   - Setiap endpoint tenant wajib memeriksa kepemilikan melalui Laravel `Policy` (`$this->authorize('update', $menu)` atau `$this->authorize('manage', $tenantOrder)`).
   - **Dilarang** menggunakan `Model::unguarded()` atau `$request->all()` ke `create()`/`update()`; selalu gunakan `$request->validated()` dari `FormRequest`.
5. **Integritas Keuangan:**
   - Harga dan total selalu dihitung ulang dari tabel `menus` di server.
   - Semua nominal uang wajib `int` (IDR), **dilarang** memakai `float` untuk kalkulasi harga, komisi, atau refund.

---

## 4. Aturan Implementasi Frontend (React 19 + TypeScript + Tailwind CSS v4)

1. **TypeScript Ketat:**
   - Aktifkan `strict: true` di `tsconfig.json`. **Dilarang** menggunakan `any`; gunakan `unknown` dengan *type narrowing* bila tipe belum pasti.
   - Semua respons API memiliki interface/type eksplisit yang selaras dengan API Resource backend.
2. **Arsitektur Komponen & State:**
   - **Server State** (katalog, daftar pesanan KDS, history, keuangan, admin) wajib dikelola via **TanStack Query** (`useQuery`, `useMutation`, invalidasi cache terstruktur dengan query key factory, mis. `orderKeys.detail(code)`).
   - **Client State** (keranjang belanja, preferensi audio mute KDS, mode pre-order) dikelola via **Zustand**.
   - **Real-Time Sync:** Event Laravel Echo langsung memperbarui cache TanStack Query (`queryClient.setQueryData` / `invalidateQueries`) agar UI *real-time* tanpa *full page reload*.
3. **Aturan Styling Tailwind CSS v4 (Wajib Mengikuti `AGENTS.md`):**
   - Gunakan token tema dari `@theme` di [src/index.css](file:///c:/laragon/www/eatsy/src/index.css) (mis. `bg-espresso`, `text-chili`, `bg-cream`) — hindari mengulang hex mentah seperti `bg-[#4b2118]` secara tersebar.
   - Aturan CSS global elemen (`html`, `body`, `button`, `input`) **wajib** berada di dalam `@layer base { ... }` agar tidak menimpa utility classes Tailwind.
   - Jangan duplikasi aturan Preflight Tailwind (`box-sizing: border-box`, reset margin).
4. **Aksesibilitas & UX Mobile:**
   - Gunakan elemen semantik (`<main>`, `<header>`, `<nav>`, `<article>`, `<button type="button">`, `<dialog>`).
   - Semua tombol ikon wajib memiliki `aria-label` berbahasa Indonesia yang jelas.
   - Selalu sediakan 4 state UI pada setiap halaman data: **Loading (Skeleton)**, **Empty State**, **Error State (+ tombol Coba Lagi)**, dan **Success State**.
   - Optimalkan semua gambar upload/aset ke format WebP dan tangani error pemuatan gambar dengan fallback.

---

## 5. Standar Kontrak API & Penanganan Error

### Format Respons Konsisten (JSON Envelope)
- **Sukses:**
```json
{
  "success": true,
  "message": "Pesanan berhasil dibuat.",
  "data": { "...": "..." },
  "meta": { "timestamp": "2026-12-29T12:30:00+07:00" }
}
```
- **Gagal / Validasi:**
```json
{
  "success": false,
  "message": "Stok Ayam Geprek Sambal Bawang tersisa 1 porsi.",
  "error_code": "INSUFFICIENT_STOCK",
  "errors": {
    "items.0.quantity": ["Melebihi stok tersedia."]
  }
}
```

### Pemetaan Kode Status HTTP
| HTTP Code | Penggunaan |
| :--- | :--- |
| `200 OK` | GET/PATCH/DELETE berhasil |
| `201 Created` | Resource baru dibuat (register, tambah menu, checkout) |
| `400 Bad Request` | Payload malformed / signature webhook tidak valid |
| `401 Unauthorized` | Belum login / token kadaluwarsa |
| `403 Forbidden` | Role tidak sesuai atau mencoba akses data tenant/user lain |
| `404 Not Found` | Resource tidak ditemukan |
| `409 Conflict` | Konflik status (mis. transisi status KDS tidak valid, idempotency conflict) |
| `422 Unprocessable Entity` | Validasi input gagal / stok tidak cukup / stan tutup |
| `429 Too Many Requests` | Rate limit terlampaui |

---

## 6. Standar Keamanan

1. **Verifikasi Webhook:** Endpoint `POST /api/v1/webhooks/payment` wajib memvalidasi header `X-Signature` (HMAC-SHA256 menggunakan `PAYMENT_WEBHOOK_SECRET`) dan menerapkan *idempotency check* agar replay webhook tidak mengkredit saldo tenant dua kali.
2. **Validasi Upload File:** Foto menu hanya menerima MIME asli `image/jpeg`, `image/png`, `image/webp` maksimal `5 MB`, disimpan dengan nama acak (UUID), dan tidak pernah dieksekusi di direktori publik.
3. **Proteksi Secret:** File `.env` tidak boleh di-commit ke Git (selalu perbarui `.env.example` tanpa nilai rahasia).
4. **Rate Limiting:** Terapkan throttle pada `/auth/login`, `/auth/register`, dan `/checkout`.

---

## 7. Alur Git, Branching & Commit

- **Penamaan Branch per PBI:**
  - `feat/pbi-04-multi-tenant-cart`
  - `fix/catalog-category-filter`
  - `refactor/split-app-monolith`
  - `docs/architecture-schema`
- **Conventional Commits:**
  - `feat(checkout): implement atomic stock locking and qris charge`
  - `fix(kds): prevent invalid status jump from received to picked_up`
  - `refactor(frontend): extract buyer shell and cart store`
  - `test(refund): add partial cancellation and ledger reversal tests`
- **PR / Merge Checklist (Selaras dengan DoD Scrum):**
  - [ ] Semua acceptance criteria PBI terpenuhi.
  - [ ] Formatter & linter lolos (`pint`, `tsc --noEmit`, `oxfmt`).
  - [ ] Test otomatis lolos tanpa regresi.
  - [ ] Tidak ada `console.log`, `dd()`, atau komentar kode mati yang tertinggal.
  - [ ] Sudah diuji pada viewport mobile (pembeli) dan tablet/desktop (KDS/admin).

---

## 8. Standar Testing & Verifikasi

### Backend (PHPUnit / Pest — Prioritas Wajib)
1. **Checkout & Concurrency:** Test checkout lintas 2 stan berhasil, total dihitung dari server, stok berkurang, dan menolak checkout bila stok habis.
2. **Webhook & Split Payment (Idempotency):** Test webhook `paid` memecah saldo bersih ke masing-masing tenant dengan tepat, dan pemanggilan webhook kedua kali tidak menggandakan saldo.
3. **Payment Expiry:** Test `ExpireUnpaidOrderJob` mengembalikan stok menu saat QRIS kadaluwarsa.
4. **KDS Authorization & State Machine:** Test tenant A tidak bisa mengubah order milik tenant B (`403`), dan transisi status hanya mengikuti urutan sah + verifikasi kode ambil.
5. **Partial Refund:** Test pembatalan 1 stan dalam order 2 stan hanya membatalkan stan tersebut, mengembalikan stok stan tersebut, dan mencatat `refund_debit` di ledger.

### Frontend (TypeScript & Vitest)
1. `tsc --noEmit` wajib lolos tanpa error sebelum build.
2. Unit test untuk utilitas kritis: pengelompokan keranjang per stan, perhitungan subtotal/total, batas maksimum kuantitas terhadap stok, dan formatter Rupiah.
3. Uji *end-to-end* manual lintas peran: buka 2 browser/tab (Mahasiswa di mobile viewport + Tenant KDS di tablet viewport) untuk memverifikasi stok *real-time*, suara KDS, dan notifikasi *"Siap diambil"*.
