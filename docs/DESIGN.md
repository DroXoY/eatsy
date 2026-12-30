# Design System & UI Guidelines — EatSy

> **Referensi Visual:** Diturunkan dari prototipe Figma Make ([src/App.tsx](file:///c:/laragon/www/eatsy/src/App.tsx) & [src/index.css](file:///c:/laragon/www/eatsy/src/index.css)) serta identitas merek di [EatSy Pitch Deck.pdf](file:///c:/laragon/www/eatsy/docs/EatSy%20Pitch%20Deck.pdf).  
> **Styling Engine:** Tailwind CSS v4 (`@tailwindcss/vite`) dengan `@theme` tokens di [src/index.css](file:///c:/laragon/www/eatsy/src/index.css).

---

## 1. Filosofi & Prinsip Desain

1. **Hangat & Menggugah Selera (*Appetizing Warmth*):** Dominasi krem hangat (`#fff8ef`), cokelat espresso gelap (`#4b2118`) untuk kontras tinggi, kuning madu (`#ffb84d`) untuk sorotan, dan merah tomat/cabai (`#e94f37`) untuk aksen urgensi & aksi utama.
2. **Cepat Dipindai (*Zero-Friction Scanning*):** Mahasiswa memesan di sela jeda kuliah 30–45 menit; harga, estimasi waktu, dan status stok harus terbaca dalam < 1 detik.
3. **Ramah Ibu Jari (*Thumb-First Mobile PWA*):** Navigasi utama, keranjang melayang (*floating cart bar*), dan tombol aksi primer ditempatkan di area bawah layar untuk penggunaan satu tangan.
4. **Glanceable KDS (Dapur Tenant):** Khusus layar KDS tenant (tablet/desktop), prioritas utama adalah ukuran teks kode ambil yang besar, warna status yang kontras, dan tombol 1-ketuk yang sulit salah tekan saat tangan sibuk di dapur.

---

## 2. Design Tokens

### 2.1 Color Palette

#### Brand & Primary Colors
| Token Name | Hex | Penggunaan |
| :--- | :--- | :--- |
| `--color-espresso` | `#4b2118` | Warna teks utama, tombol primer, header/card gelap, bottom sheet CTA |
| `--color-espresso-hover` | `#683125` | State hover tombol primer |
| `--color-espresso-deep` | `#2b120e` | Backdrop modal/dialog (dengan opacity 55%) |
| `--color-honey` | `#ffb84d` | Banner hero, highlight avatar profil, aksen CTA di atas latar gelap |
| `--color-honey-soft` | `#ffebc7` | Badge nomor langkah, chip info, latar ikon aktif bottom nav |
| `--color-chili` | `#e94f37` | Aksen merek `"Sy"`, label eyebrow uppercase, status aktif, badge notifikasi, tombol logout |
| `--color-chili-hover` | `#f36a4a` | State hover tombol danger/aksen |

#### Neutral & Surface Colors
| Token Name | Hex | Penggunaan |
| :--- | :--- | :--- |
| `--color-canvas` | `#f1e2d5` | Latar luar (*desktop frame backdrop*) pada `<body>` |
| `--color-cream` | `#fff8ef` | Permukaan utama aplikasi (*app background*) |
| `--color-cream-input` | `#fffaf5` | Latar field input & form |
| `--color-cream-soft` | `#fff0e2` | Latar tombol sekunder, chip stok, empty state ikon |
| `--color-surface` | `#ffffff` | Kartu menu, kartu order, modal, bottom navigation |
| `--color-border-warm` | `rgba(75, 33, 24, 0.08)` | Garis tepi halus kartu & pemisah (`border-[#4b2118]/8`) |
| `--color-border-strong` | `rgba(75, 33, 24, 0.14)` | Garis tepi input & tombol outline |
| `--color-sand` | `#f2dfcf` | Placeholder latar gambar menu |
| `--color-taupe-line` | `#e9d8ce` | Garis stepper progres yang belum selesai |
| `--color-text-secondary` | `#75564e` | Label form, subjudul, tombol back |
| `--color-text-muted` | `#8e746a` | Metadata (nama stan, waktu, keterangan stok normal) |
| `--color-text-subtle` | `#aa9186` | Placeholder input, catatan kaki (*disclaimer*) |
| `--color-text-warm-brown` | `#6d4035` | Teks deskripsi di atas permukaan kuning madu (`#ffb84d` / `#ffebc7`) |

#### Semantic & Status Colors
| Status | Background | Text / Accent | Penggunaan |
| :--- | :--- | :--- | :--- |
| **Diterima / Menunggu** | `#fff0e9` | `#e25b32` | Pesanan baru masuk KDS, peringatan stok menipis (`<= 5`) |
| **Sedang Dimasak** | `#fff3ce` | `#906b00` | Badge status memasak di KDS & tracking |
| **Siap Diambil / Sukses / Buka** | `#ffebc7` / `#e8f5ef` | `#27896f` | Indikator tenant buka, pesanan siap diambil, settlement lunas |
| **Sudah Diambil / Selesai** | `#f5e8df` | `#75564e` | Badge history pesanan selesai |
| **Habis / Nonaktif** | `#f5f5f4` (`stone-100`) | `#44403c` (`stone-700`) | Kartu menu stok 0 (gambar `grayscale opacity-60`) |
| **Bahaya / Hapus / Refund** | `#fff0e9` | `#9d3021` | Tombol hapus menu, status batal / refund ditolak |

#### Tenant Avatar Swatches (Default Preset)
- Preset 1 (Warm Peach): `#ffede6`
- Preset 2 (Butter Yellow): `#fff0c8`
- Preset 3 (Fresh Lime): `#e8f3d2`
- Preset 4 (Sky Mint): `#e0f2fe` (tambahan untuk tenant ke-4 & ke-5 saat pilot)
- Preset 5 (Soft Lavender): `#f3e8ff`

---

### 2.2 Konfigurasi Token Tailwind CSS v4 (`src/index.css`)
Semua token warna dan tipografi didaftarkan di blok `@theme` pada [src/index.css](file:///c:/laragon/www/eatsy/src/index.css) agar konsisten dan menghindari *hardcoded hex* berulang di JSX:

```css
@theme {
  --font-sans: "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif;

  /* Brand */
  --color-espresso: #4b2118;
  --color-espresso-hover: #683125;
  --color-espresso-deep: #2b120e;
  --color-honey: #ffb84d;
  --color-honey-soft: #ffebc7;
  --color-chili: #e94f37;
  --color-chili-hover: #f36a4a;

  /* Surfaces */
  --color-canvas: #f1e2d5;
  --color-cream: #fff8ef;
  --color-cream-input: #fffaf5;
  --color-cream-soft: #fff0e2;
  --color-sand: #f2dfcf;

  /* Text */
  --color-ink-secondary: #75564e;
  --color-ink-muted: #8e746a;
  --color-ink-subtle: #aa9186;
  --color-ink-warm: #6d4035;

  /* Semantic */
  --color-status-received-bg: #fff0e9;
  --color-status-received-fg: #e25b32;
  --color-status-cooking-bg: #fff3ce;
  --color-status-cooking-fg: #906b00;
  --color-status-ready-bg: #e8f5ef;
  --color-status-ready-fg: #27896f;
  --color-status-done-bg: #f5e8df;
  --color-danger: #9d3021;
}
```

---

### 2.3 Tipografi (`Plus Jakarta Sans`)
Font utama: **`Plus Jakarta Sans`** (weights: `400`, `500`, `600`, `700`, `800`).

| Role | Size | Weight | Line Height | Tracking | Penggunaan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Display / Hero** | `30px`–`36px` | `800` (ExtraBold) | `1.02`–`1.08` | `-0.055em` | Judul banner beranda, kode pengambilan (`ES-254`), judul halaman utama |
| **Section Heading** | `24px`–`28px` | `800` | `1.15` | `-0.045em` | Judul seksi (*"Mau makan apa hari ini?"*), modal title |
| **Card Title** | `14px`–`16px` | `800` | `1.3` | `-0.025em` | Nama menu, nama tenant, judul pesanan KDS |
| **Price / Metric** | `14px`–`24px` | `900` (`font-black`) | `1.1` | `-0.02em` | Nominal Rupiah (`tabular-nums`), statistik KPI, estimasi waktu |
| **Body** | `13px`–`14px` | `500`–`600` | `1.5` | `0` | Deskripsi, ringkasan pesanan, pesan error/info |
| **Eyebrow Label** | `10px`–`12px` | `800` | `1.2` | `+0.12em`–`+0.14em` | Label kategori uppercase di atas heading (`text-chili uppercase`) |
| **Badge / Caption** | `10px`–`11px` | `700`–`800` | `1.2` | `+0.02em` | Badge status, stok tersisa, label navigasi bawah |

> **Catatan Aksesibilitas:** Pada prototipe Figma Make terdapat beberapa label berukuran `8px`–`9px`. Pada implementasi produksi, **minimum ukuran font teks terbaca ditetapkan `11px` (`text-[11px]`)**, kecuali angka badge kecil (`10px`), agar tetap nyaman dibaca di layar HP dan memenuhi keterbacaan standar.

---

### 2.4 Spacing, Radius & Elevation

#### Border Radius
| Token / Class | Nilai | Penggunaan |
| :--- | :--- | :--- |
| **Shell / Hero** | `24px`–`34px` | Banner hero, kartu utama checkout/tracking/profil, bottom sheet top corners |
| **Card** | `20px` | Kartu menu, kartu pesanan KDS, floating cart bar |
| **Inner Surface / Input** | `14px`–`16px` | Foto dalam kartu menu, input form, banner informasi, box item di KDS |
| **Chip / Pill / CTA** | `9999px` (`rounded-full`) | Tombol aksi utama, search bar, filter kategori, badge status, quantity control |

#### Elevation (Shadow)
- **Card Soft:** `shadow-[0_8px_24px_rgba(75,33,24,0.05)]`
- **Panel Elevated:** `shadow-[0_18px_60px_rgba(75,33,24,0.08)]`
- **Floating Cart Bar:** `shadow-[0_14px_40px_rgba(75,33,24,0.32)]`
- **Bottom Navigation:** `shadow-[0_-10px_35px_rgba(75,33,24,0.10)]`

---

## 3. Strategi Layout & Responsivitas per Peran

Berbeda dengan prototipe awal yang mengunci semua halaman ke `max-w-[430px]`, desain produksi membagi layout menjadi **dua cangkang (*shell*)**:

### 3.1 Buyer Shell (Mahasiswa — Mobile-First PWA)
- **Mobile (`< 640px`):** Full width (`100%`), padding horizontal `16px` (`px-4`), ruang bawah `pb-36` agar tidak tertutup *floating cart bar* dan *bottom nav*.
- **Desktop/Tablet (`>= 640px`):** Kontainer terpusat `max-w-[430px]` dengan bayangan lembut di atas latar `#f1e2d5` (atau opsional mode responsif 2–4 kolom katalog bila diakses dari laptop saat *pre-order* di kelas).
- **Navigasi:** Sticky top header (`h-16`, logo EatSy + tombol profil/login) + Fixed Bottom Navigation 3 tab (`Beranda`, `Pesanan/History`, `Keranjang`).

### 3.2 Operational Shell (Tenant KDS & Admin Panel — Responsive Tablet/Desktop)
- **Mobile (`< 768px`):** 1 kolom kartu pesanan, bottom navigation (`KDS`, `Menu`, `Keuangan`, `Riwayat`).
- **Tablet Landscape (`768px–1024px`) — Target Utama KDS Dapur:** Full-width container (`max-w-5xl`), header KDS dengan tombol status **Buka/Tutup Stan** + **Toggle Suara Notifikasi**, grid pesanan **2–3 kolom** dikelompokkan/diurutkan berdasarkan urgensi (`Diterima` → `Dimasak` → `Siap diambil`).
- **Desktop (`>= 1024px`) — Target Utama Admin Panel:** Sidebar kiri (`w-64`, tema `#4b2118` espresso gelap) + area konten utama (`#fff8ef`) dengan tabel ringkas, filter tanggal, dan kartu metrik KPI.

---

## 4. Spesifikasi Komponen Utama

| Komponen | Aturan Visual & Interaksi |
| :--- | :--- |
| **Primary Button** | `rounded-full bg-espresso text-white font-extrabold py-3.5 px-5`, hover `bg-espresso-hover -translate-y-0.5`, disabled `bg-[#cbb6ad] cursor-not-allowed`. Tinggi minimal `44px`. |
| **Accent Button (on Dark)** | `rounded-full bg-honey text-espresso font-extrabold`, hover `bg-white`. Dipakai di ringkasan keranjang gelap. |
| **Menu Card** | Grid 2 kolom di mobile (`gap-3`), foto `aspect-[4/3]` / `h-28 rounded-[16px]`, badge tag kiri atas, badge waktu masak kanan bawah, stok menipis (`<= 5`) warna `#e25b32`. Jika `stock === 0`: kartu `stone-100`, gambar `grayscale opacity-60`, badge `"Habis"`, tombol `+` nonaktif. |
| **QuantityControl** | Saat `0`: tombol lingkaran `+` (`bg-espresso text-white`). Saat `> 0`: pill `- [qty] +` dengan tombol `+` berwarna `bg-honey text-espresso`; tombol `+` otomatis `disabled` saat `qty >= stock`. |
| **Cart Tenant Group** | *(Upgrade dari prototipe)* Setiap stan dikelompokkan dalam kartu tersendiri dengan header nama stan + estimasi waktu siap stan + daftar item + subtotal stan. |
| **QRIS Checkout Card** | QR code asli (SVG/Canvas QR generator dari payload dinamis), label nominal bold, *live countdown timer* (`MM:SS`) dengan warna peringatan saat `< 2 menit`, dan indikator status *real-time*. |
| **Order Status Stepper** | 4 langkah visual (`Dibayar` → `Diterima` → `Dimasak` → `Siap`), titik selesai `bg-espresso`, titik aktif `bg-chili` (animasi pulse lembut), titik belum `bg-[#f5e8df]`. Dilengkapi kartu status per stan dan blok **Kode Pengambilan** besar (`text-4xl font-black tracking-[0.08em]`). |
| **KDS Order Card** | Header menampilkan **Kode Ambil besar**, nama pemesan, badge waktu ambil (sorotan khusus jika *Pre-Order Terjadwal*), daftar item jelas, dan 1 tombol CTA lebar penuh sesuai tahap berikutnya (`Mulai Masak` → `Tandai Siap` → `Verifikasi & Sudah Diambil`) + opsi sekunder `"Batalkan / Bahan Habis"`. |
| **Modal / Bottom Sheet** | Pada mobile muncul sebagai *bottom sheet* (`rounded-t-[30px]`) dengan backdrop `bg-espresso-deep/55 backdrop-blur-sm`. Pada desktop tampil terpusat (`max-w-md rounded-[26px]`). Menggunakan elemen `<dialog>` atau *focus-trapped dialog* aksesibel. |
| **Toast & Notification** | Banner mengambang di atas viewport untuk umpan balik aksi (stok tersimpan, pesanan baru masuk, pesanan siap diambil) dengan kontras tinggi dan ikon semantik. |

---

## 5. Aset Visual, Ikon & Aksesibilitas

- **Ikonografi:** Menggunakan ikon vektor SVG *stroke* (`strokeWidth="1.8"`, `strokeLinecap="round"`, `strokeLinejoin="round"`) — konsisten dengan gaya *custom SVG* di prototipe atau paket `lucide-react` dengan ketebalan garis yang sama.
- **Optimasi Gambar:** Seluruh foto menu di `public/assets/` wajib dikonversi ke **WebP** (lebar maks `800px`, kualitas `80%`, target `< 150 KB/file`) dengan `loading="lazy"` dan fallback visual `"Foto tidak tersedia"` saat gagal muat.
- **Target Sentuh (*Touch Target*):** Semua tombol interaktif minimal `44×44px` (`min-h-11 min-w-11`), terutama tombol di KDS dan formulir mobile.
- **Motion & Aksesibilitas:** Menghormati `motion-safe:` / `prefers-reduced-motion`, menyertakan `aria-label` untuk tombol ikon, `aria-live="polite"` untuk pembaruan status pesanan dan error form, serta `focus-visible:outline-2` yang terlihat jelas.
