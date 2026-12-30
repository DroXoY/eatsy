# Technical Architecture — EatSy

> **Arsitektur:** Decoupled SPA/PWA Frontend + RESTful API Backend + Real-Time WebSocket Broadcast  
> **Stack Utama:** React 19 (TypeScript + Vite 8 + Tailwind CSS v4 + PWA) · Laravel 11/12 API (PHP 8.3+) · MySQL 8 (Laragon) · Laravel Reverb

---

## 1. Gambaran Arsitektur Sistem (High-Level)

```mermaid
flowchart LR
    subgraph Clients["Client Apps (React 19 PWA)"]
        S["Mahasiswa (Mobile Browser / PWA)\nSelf-Order QR & Pre-Order"]
        T["Tenant KDS (Tablet / HP)\nOrder Queue + Audio Alert"]
        A["Admin Kantin (Desktop)\nTenant, Monitoring & Settlement"]
    end

    subgraph WebServer["Laragon Local / Production Server"]
        API["Laravel 11/12 REST API\n(Sanctum Auth, Services, Policies)"]
        WS["Laravel Reverb\n(WebSocket Server)"]
        QUEUE["Laravel Queue Worker\n(Notifications, Expiry Jobs)"]
    end

    subgraph Data["Data & External Adapters"]
        DB[("MySQL 8.0+\n(InnoDB ACID)")]
        FS["Storage (Local / S3)\nOptimized WebP Menu Photos"]
        PG["PaymentGatewayInterface\n- SimulatedQrisGateway (Default)\n- Midtrans / Xendit (Adapter Ready)"]
    end

    S <-->|"HTTPS JSON REST"| API
    T <-->|"HTTPS JSON REST"| API
    A <-->|"HTTPS JSON REST"| API

    S <-->|"WSS (Stock & Order Status)"| WS
    T <-->|"WSS (New Paid Order KDS)"| WS
    A <-->|"WSS (Live Dashboard)"| WS

    API --> DB
    API --> FS
    API --> PG
    PG -->|"Signed Webhook"| API
    API -->|"Broadcast Events"| WS
    API --> QUEUE
    QUEUE --> DB
    QUEUE --> WS
```

---

## 2. Pemilihan Tech Stack

| Layer | Teknologi | Alasan Pemilihan |
| :--- | :--- | :--- |
| **Frontend UI** | React 19 + TypeScript 5.7 + Vite 8 + Tailwind CSS v4 | Melanjutkan fondasi prototipe Figma Make; cepat, *type-safe*, mudah dipecah modular. |
| **PWA** | `vite-plugin-pwa` (Workbox) | Memenuhi **PBI-01**: *manifest*, *Add to Home Screen*, dan caching aset statis. |
| **Routing Frontend** | `react-router-dom` v7 | Mendukung deep-link QR meja (`/canteen?table=5`), pre-order (`/preorder`), KDS (`/kds`), dan Admin (`/admin`). |
| **Server State & Realtime** | `@tanstack/react-query` + `laravel-echo` + `pusher-js` | Sinkronisasi katalog/stok, cache cerdas, retry otomatis, dan pembaruan instan via WebSocket. |
| **Client State** | `zustand` (dengan `persist` ke `localStorage`) | Menyimpan keranjang multi-stan dan preferensi sesi agar tidak hilang saat refresh. |
| **Backend API** | Laravel 11/12 (PHP 8.3+) | Berjalan mulus di lingkungan **Laragon**, matang untuk REST API, RBAC Policies, DB Transactions, dan Queue. |
| **Auth** | Laravel Sanctum (Bearer Token / SPA Cookie) | Ringan, aman, mendukung peran `student`, `tenant_owner`, dan `admin`. |
| **Real-Time Engine** | Laravel Reverb (dengan *fallback* polling 5s) | First-party WebSocket Laravel tanpa ketergantungan layanan berbayar; cocok untuk KDS & stok real-time. |
| **Database** | MySQL 8.0+ (InnoDB) | Mendukung transaksi ACID penuh dan *row-level locking* (`FOR UPDATE`) untuk anti-*overselling* dan integritas *split payment*. |
| **QR & Payment** | `PaymentGatewayInterface` (`SimulatedQrisGateway`) + `qrcode.react` | Memungkinkan demo QRIS dinamis + webhook lokal untuk UAS, sekaligus siap diganti Midtrans/Xendit tanpa ubah kode bisnis. |

---

## 3. Struktur Direktori Proyek (Monorepo Ringkas di Laragon)

Proyek diorganisasi agar kode frontend yang sudah ada dan backend Laravel terpisah rapi namun berada dalam satu repositori kerja:

```text
c:\laragon\www\eatsy\
├── docs/                           # Dokumentasi proyek (Pitch Deck, Backlog, PRD, DESIGN, ARCHITECTURE, SCHEMA, RULES)
├── backend/                        # Aplikasi Laravel 11/12 API
│   ├── app/
│   │   ├── Contracts/              # Interfaces (PaymentGatewayInterface, dsb.)
│   │   ├── DTOs/                   # Readonly Data Transfer Objects (CheckoutData, SplitResult)
│   │   ├── Enums/                  # UserRole, OrderStatus, TenantOrderStatus, PaymentStatus, LedgerType
│   │   ├── Events/                 # MenuStockUpdated, TenantOrderCreated, TenantOrderStatusUpdated
│   │   ├── Http/
│   │   │   ├── Controllers/Api/V1/ # Thin controllers per domain (Auth, Catalog, Checkout, Kds, Admin, Finance)
│   │   │   ├── Middleware/         # RoleMiddleware, VerifyWebhookSignature
│   │   │   ├── Requests/           # FormRequest validation per endpoint
│   │   │   └── Resources/          # JSON API Resource transformers
│   │   ├── Jobs/                   # ExpireUnpaidOrderJob
│   │   ├── Models/                 # Eloquent models & relasi
│   │   ├── Policies/               # Authorization (TenantMenuPolicy, TenantOrderPolicy, AdminPolicy)
│   │   └── Services/
│   │       ├── Payment/            # SimulatedQrisGateway, MidtransQrisGateway (stub)
│   │       ├── CheckoutService.php
│   │       ├── SplitPaymentService.php
│   │       ├── StockService.php
│   │       ├── EtaCalculatorService.php
│   │       ├── KdsOrderService.php
│   │       ├── RefundService.php
│   │       └── SettlementService.php
│   ├── database/
│   │   ├── migrations/
│   │   └── seeders/                # Seeder data awal (3 tenant, 6 menu, akun mhs1–3, admin)
│   ├── routes/
│   │   ├── api.php
│   │   └── channels.php            # Otorisasi channel WebSocket (public catalog, private tenant/user)
│   └── tests/Feature/              # PHPUnit/Pest tests untuk alur kritis
└── frontend/                       # (atau root src/ saat ini yang direfaktor) React 19 PWA
    ├── public/
    │   ├── assets/                 # Logo & foto menu (WebP terkompresi)
    │   └── sounds/                 # Audio chime KDS & notifikasi siap ambil
    └── src/
        ├── app/                    # Router, Providers (QueryClient, Echo, Toast), Layouts (BuyerShell, OperationalShell)
        ├── features/
        │   ├── auth/               # Login, Register, Profile, RoleGuard
        │   ├── catalog/            # HomeCatalog, TenantChips, MenuCard, RealTimeStockListener
        │   ├── cart/               # CartStore (Zustand), CartTenantGroup, EtaSummary
        │   ├── checkout/           # CheckoutPage, ScheduleModal, QrisPaymentPanel
        │   ├── tracking/           # OrderTrackingPage, ActiveOrderBanner, BrowserNotificationHook
        │   ├── kds/                # KdsDashboard, KdsOrderCard, PickupVerificationModal, AudioAlertToggle
        │   ├── tenant-menu/        # ManageMenuPage, MenuFormDialog, StockEditorSheet
        │   ├── finance/            # TenantFinancePage, DailySalesChart, SettlementList
        │   ├── refunds/            # PartialRefundModal, RefundStatusBadge
        │   └── admin/              # AdminDashboard, TenantManagementTable, SettlementApproval, RefundMonitoring
        ├── services/               # apiClient (Axios/Fetch + interceptor), echoClient, paymentApi, orderApi
        └── shared/                 # Design system UI primitives (Button, Badge, Dialog, Icon, EmptyState), utils (rupiah, date)
```

> **Catatan Migrasi dari Prototipe Saat Ini:** File [src/App.tsx](file:///c:/laragon/www/eatsy/src/App.tsx) (2.270 baris) akan dipecah ke dalam modul-modul di `src/features/*` dan `src/shared/*`, serta plugin internal Figma Make di [vite.config.ts](file:///c:/laragon/www/eatsy/vite.config.ts) akan dibersihkan dan diganti dengan `@vitejs/plugin-react`, `@tailwindcss/vite`, dan `vite-plugin-pwa`.

---

## 4. Alur Data & Proses Kritis (Sequence Diagrams)

### 4.1 Multi-Tenant Checkout, Atomic Stock Lock & Split Payment (`PBI-04`, `PBI-06`, `PBI-07`, `PBI-08`, `PBI-09`)

```mermaid
sequenceDiagram
    actor M as Mahasiswa (PWA)
    participant API as Laravel CheckoutService
    participant DB as MySQL (InnoDB)
    participant PG as PaymentGateway (QRIS)
    participant WS as Laravel Reverb (WS)
    actor KDS as Tenant KDS

    M->>API: POST /api/v1/checkout (items[], pickup_mode, idempotency_key)
    API->>DB: BEGIN TRANSACTION
    API->>DB: SELECT menus ... FOR UPDATE (cek stok & harga asli DB)
    alt Stok tidak cukup / menu nonaktif
        DB-->>API: Rollback
        API-->>M: 422 Unprocessable Entity (detail item kurang stok)
    else Stok mencukupi
        API->>DB: Decrement stock + Insert stock_movements (order_reserved)
        API->>DB: Insert orders + tenant_orders (pending_payment) + tenant_order_items
        API->>PG: createQrisCharge(order_code, total_amount)
        PG-->>API: qris_payload, external_ref, expires_at (+10 mnt)
        API->>DB: Insert payments (pending) & COMMIT
        API->>WS: Broadcast MenuStockUpdated (public channel)
        API-->>M: 201 Created (order_id, qris_payload, expires_at)
    end

    Note over M,PG: Mahasiswa scan QRIS (atau klik "Simulasikan Bayar Lunas" pada mode UAS)
    PG->>API: POST /api/v1/webhooks/payment (HMAC signed, status=paid)
    API->>DB: BEGIN TRANSACTION (idempotent check)
    API->>DB: Update payments=paid, orders=paid, tenant_orders=received
    API->>DB: SplitPaymentService: Insert tenant_wallet_ledgers (escrow_credit - commission_debit) & update tenants.current_balance
    API->>DB: COMMIT
    API->>WS: Broadcast TenantOrderCreated -> private-tenant.{tenantId}
    API->>WS: Broadcast OrderPaymentConfirmed -> private-order.{orderId}
    WS-->>KDS: Pesanan baru muncul otomatis + bunyi audio chime
    WS-->>M: Pindah otomatis ke halaman Tracking + tampil Kode Ambil
```

### 4.2 Update Status KDS → Pelacakan & Notifikasi Browser (`PBI-10`, `PBI-11`, `PBI-13`)

```mermaid
sequenceDiagram
    actor KDS as Tenant KDS
    participant API as Laravel KdsOrderService
    participant DB as MySQL
    participant WS as Laravel Reverb
    actor M as Mahasiswa (PWA)

    KDS->>API: PATCH /api/v1/tenant/orders/{id}/status (status=cooking)
    API->>DB: Validasi ownership & transisi status -> Update cooking_at
    API->>WS: Broadcast TenantOrderStatusUpdated
    WS-->>M: Stepper & kartu stan berubah ke "Dimasak"

    KDS->>API: PATCH /api/v1/tenant/orders/{id}/status (status=ready)
    API->>DB: Update status=ready, ready_at
    API->>WS: Broadcast TenantOrderStatusUpdated (status=ready)
    WS-->>M: Trigger Web Notification API ("Pesanan Dapur Bu Rini siap diambil! Kode: ES-254")

    Note over M,KDS: Mahasiswa tiba di stan & menunjukkan kode ES-254
    KDS->>API: POST /api/v1/tenant/orders/{id}/verify-pickup (pickup_code="ES-254")
    API->>DB: Verifikasi kode cocok -> Update status=picked_up, picked_up_at
    API->>WS: Broadcast TenantOrderStatusUpdated (status=picked_up)
    WS-->>M: Pesanan selesai & masuk ke History
```

### 4.3 Pembatalan & Refund Parsial (`PBI-18`)
1. Pembeli (selama sub-order masih `received`) atau Tenant (jika bahan habis mendadak sebelum `picked_up`) memicu `POST /api/v1/orders/{tenantOrderId}/cancel`.
2. Dalam satu `DB::transaction()`:
   - Status `tenant_orders` tersebut diubah menjadi `cancelled` (sub-order stan lain dalam master `orders` yang sama **tetap berjalan normal**).
   - Stok item pada sub-order tersebut dikembalikan (`stock_movements: order_cancelled`) dan disiarkan via `MenuStockUpdated`.
   - Record baru dibuat di tabel `refunds` sebesar `subtotal_amount` sub-order tersebut (`status = approved` jika dibatalkan tenant, atau `requested` jika diajukan pembeli).
   - `SplitPaymentService` mencatat jurnal pembalik `refund_debit` pada `tenant_wallet_ledgers` dan mengurangi `tenants.current_balance`.
   - Event disiarkan ke pembeli, tenant, dan panel admin.

### 4.4 Algoritma Estimasi Waktu Siap Saji (`PBI-17`)
Dihitung dinamis oleh `EtaCalculatorService` sebelum pembayaran:
```text
ETA_stan (menit) = max(prep_time_minutes item di keranjang stan tersebut)
                 + (jumlah sub-order aktif di KDS stan tersebut * 3 menit)
```
- Jika mode `asap`: `estimated_ready_at = now() + ETA_stan`.
- Jika mode `scheduled` (Pre-Order kelas): `estimated_ready_at = scheduled_pickup_at` (dengan validasi `scheduled_pickup_at >= now() + max(ETA_semua_stan)`).

---

## 5. Kontrak REST API (Ringkasan Endpoint `/api/v1`)

### Public & Auth
- `POST /auth/register` — Registrasi mahasiswa (NIM, nama, email, password)
- `POST /auth/login` — Login multi-role (student / tenant_owner / admin)
- `POST /auth/logout` — Revoke token aktif
- `GET /auth/me` & `PATCH /auth/password` — Profil & ubah kata sandi
- `GET /catalog` — Daftar stan aktif, kategori, dan semua menu beserta stok *real-time*
- `POST /cart/estimate` — Hitung ulang subtotal per stan, biaya layanan, total, dan estimasi waktu siap (PBI-17)

### Buyer / Student (`role:student`)
- `POST /checkout` — Buat master order, kunci stok, terbitkan QRIS (wajib header `Idempotency-Key`)
- `GET /orders` — Daftar pesanan aktif & riwayat pesanan mahasiswa
- `GET /orders/{orderCode}` — Detail master order, sub-order per stan, kode ambil, dan status pembayaran
- `POST /orders/sub/{tenantOrderId}/refund-request` — Ajukan pembatalan/refund parsial (PBI-18)

### Payment Webhook & Simulator
- `POST /webhooks/payment` — Endpoint webhook bertanda tangan HMAC (memicu *split payment* & KDS)
- `POST /payments/{paymentId}/simulate` — *(Hanya aktif saat `APP_ENV=local/staging` & driver `simulated_qris`)* Mensimulasikan pembayaran sukses atau gagal dengan memicu alur webhook asli.

### Tenant Owner (`role:tenant_owner`)
- `PATCH /tenant/status` — Buka/tutup stan sementara
- `GET|POST /tenant/menus`, `PATCH|DELETE /tenant/menus/{id}` — CRUD menu & toggle aktif/nonaktif (PBI-03)
- `PATCH /tenant/menus/{id}/stock` — Update stok cepat & catat `stock_movements`
- `GET /tenant/orders` — Daftar antrean KDS aktif & riwayat selesai (PBI-09)
- `PATCH /tenant/orders/{id}/status` — Ubah status `received → cooking → ready` (PBI-10)
- `POST /tenant/orders/{id}/verify-pickup` — Verifikasi kode ambil & tandai `picked_up` (PBI-13)
- `POST /tenant/orders/{id}/cancel` — Batalkan sub-order (bahan habis) & picu refund parsial (PBI-18)
- `GET /tenant/finance/summary` — Rekap penjualan harian, komisi, saldo berjalan (PBI-16)
- `GET /tenant/finance/settlements` — Daftar & status pencairan dana ke rekening stan (PBI-16)

### Canteen Admin (`role:admin`)
- `GET /admin/overview` — Ringkasan transaksi berjalan, GMV harian, jumlah tenant aktif (PBI-14)
- `GET|POST /admin/tenants`, `PATCH /admin/tenants/{id}` — Daftarkan, ubah komisi, aktif/nonaktifkan tenant (PBI-14)
- `GET /admin/refunds`, `PATCH /admin/refunds/{id}` — Pantau & proses status refund parsial (PBI-18)
- `GET|POST /admin/settlements`, `PATCH /admin/settlements/{id}` — Buat & konfirmasi pencairan dana tenant (PBI-16)

---

## 6. Channel WebSocket (Laravel Reverb)

| Channel | Tipe | Event | Penerima |
| :--- | :--- | :--- | :--- |
| `catalog` | Public | `MenuStockUpdated`, `MenuCatalogChanged`, `TenantAvailabilityChanged` | Semua pembeli yang membuka katalog |
| `tenant.{tenantId}` | Private (Auth + Policy) | `TenantOrderCreated`, `TenantOrderCancelled` | Layar KDS tenant terkait |
| `order.{orderId}` | Private (Auth + Owner) | `OrderPaymentConfirmed`, `TenantOrderStatusUpdated`, `RefundStatusUpdated` | Halaman checkout & tracking pembeli |
| `admin.monitoring` | Private (Role Admin) | `OrderActivityLogged` | Dashboard monitoring pengelola kantin |

---

## 7. Keamanan & Ketahanan Sistem
1. **Zero Client Trust:** Harga menu, biaya layanan, komisi, dan total pembayaran selalu dihitung ulang dari database di backend — frontend hanya mengirim `{ menu_id, quantity }`.
2. **Idempotency & Concurrency:** Checkout menggunakan `idempotency_key` unik untuk mencegah pesanan ganda saat sinyal HP lambat; pengurangan stok menggunakan `lockForUpdate()` dengan urutan `ORDER BY id ASC` untuk mencegah *deadlock* MySQL.
3. **Expiry Automation:** Job terjadwal (`ExpireUnpaidOrderJob`) setiap menit membatalkan transaksi `pending` yang melewati `expires_at` dan mengembalikan stok secara otomatis.
4. **Isolasi Multi-Tenant:** Setiap aksi di `/api/v1/tenant/*` diverifikasi menggunakan Laravel Policy (`$tenantOrder->tenant_id === $user->tenant->id`) agar satu stan tidak pernah bisa melihat atau mengubah data stan lain.
