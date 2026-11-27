# STYLE.md: Panduan Desain & Frontend Aplikasi QIW

> **Untuk AI / developer:** Baca file ini sampai habis SEBELUM menulis kode apa pun.
> Semua keputusan UI, warna, layout, animasi, dan teks wajib mengikuti dokumen ini.
> Kalau ada instruksi yang bertentangan dengan file ini, tanyakan dulu ke pemilik project, jangan menebak.

---

## 1. Ringkasan Project

| Aspek | Ketentuan |
|---|---|
| Nama aplikasi | **QIW** |
| Backend | **Laravel** (API / Inertia, ikuti setup project yang ada) |
| Frontend | **React.js** + Tailwind CSS v3 + Motion (framer-motion) |
| Tipe aplikasi | **PWA (Progressive Web App)** |
| Responsivitas | **WAJIB responsif di semua perangkat** (mobile, tablet, desktop) dengan bobot yang sama |
| Tema warna | **Merah, Kuning, Biru** (+ netral) |
| Karakter desain | **Modern, terasa canggih, ramah pengguna, terasa dibuat manusia** |

---

## 1A. Setup Tailwind CSS (WAJIB DIBACA AI)

**PENTING:** Project ini menggunakan **Tailwind CSS v3.4.1** (BUKAN v4).

### Struktur File CSS:
```
frontend/
├── src/
│   ├── index.css          → @import './styles/global.css'
│   └── styles/
│       └── global.css     → @tailwind base; @tailwind components; @tailwind utilities;
├── tailwind.config.js     → Konfigurasi warna, font, radius custom
└── postcss.config.js      → PostCSS config
```

### File `tailwind.config.js`:
Semua token warna, font, dan radius sudah dikonfigurasi di file ini. Jangan hardcode warna!

**Token yang tersedia:**
- Warna: `brand`, `brand-hover`, `brand-light`, `link`, `link-light`, `accent`, `ink-900`, `ink-700`, `ink-500`, `surface`, `canvas`, `danger`, `success`
- Radius: `rounded-btn` (8px), `rounded-sheet` (16px)
- Font: `font-sans` (Plus Jakarta Sans)

### Cara Pakai di JSX:
```jsx
// ✅ BENAR - pakai token
<div className="bg-brand text-white rounded-btn">
<button className="bg-link hover:bg-link-hover">

// ❌ SALAH - jangan hardcode
<div style={{ backgroundColor: '#E5322D' }}>
<div className="bg-[#1F5FD6]">
```

### File CSS (`global.css`):
```css
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  /* CSS variables untuk non-Tailwind usage */
  --red-500: #E5322D;
  --blue-500: #1F5FD6;
  /* ... dst */
}
```

### Jangan Install Tailwind v4!
Kalau ada error terkait Tailwind, jangan upgrade ke v4.

---

## 2. Target Rasa: "Modern & Canggih", Bukan "Kuno" dan Bukan "AI Slop"

Ada dua kegagalan yang harus dihindari sekaligus:

| Terlalu kuno (JANGAN) | AI slop (JANGAN) | Target QIW (LAKUKAN) |
|---|---|---|
| Tampilan ala Bootstrap/admin panel 2015 | Glow neon, gradient ungu, glassmorphism di mana-mana | Bersih, berani, terasa seperti aplikasi native terbaru |
| Border abu-abu di semua elemen, sudut kotak | Semua konten jadi card melayang dengan shadow tebal | Permukaan berlapis halus, sudut membulat, kedalaman tipis |
| Teks kecil, padat, semua ukuran mirip | Hero raksasa dengan slogan kosong | Tipografi besar dan tegas dengan hierarki jelas |
| Tidak ada animasi, terasa kaku | Animasi melayang dan berdenyut tanpa fungsi | Micro-interaction halus yang memberi feedback |
| Hamburger menu, tabel di mobile, select bawaan browser | Ikon dalam lingkaran gradient di setiap section | Bottom nav, bottom sheet, chip, segmented control |

**Acuan rasa:** aplikasi seperti Gojek/GoPay terbaru, Revolut, Linear, Apple Wallet, Arc. Rapi, percaya diri, banyak ruang napas, dan setiap sentuhan terasa responsif.

---

## 3. Prinsip Desain

1. **Responsif di semua perangkat.** Desktop (1024px+), tablet (768-1023px), dan mobile (320-767px) semua sama pentingnya. Desain harus berfungsi sempurna di ketiganya tanpa prioritas khusus.
2. **Gunakan breakpoint Tailwind standar:** `sm:`, `md:`, `lg:`, `xl:`, `2xl:`. Mobile = default (tanpa prefix), tablet = `md:`, desktop = `lg:`.
3. **Berani di tipografi dan warna, hemat di efek.** Kesan canggih datang dari ukuran huruf yang tegas, spasi lega, dan blok warna solid, bukan dari glow.
4. **Kedalaman lewat lapisan.** Bedakan level dengan warna permukaan (`bg-canvas`, `bg-surface`) dan bayangan sangat tipis, bukan border tebal.
5. **Terasa hidup.** Setiap elemen yang bisa disentuh wajib memberi feedback visual (press, hover, loading, sukses).
6. **Satu fokus per layar.** Pengguna harus tahu aksi utama dalam 3 detik.
7. **Konsisten.** Komponen dasar dibuat sekali lalu dipakai ulang.

---

## 4. Sistem Warna

### 4.1 Peran Warna

| Warna | Peran | Dipakai untuk |
|---|---|---|
| **Merah** | Brand utama | Tombol aksi utama, blok header/hero brand, elemen aktif penting, logo |
| **Biru** | Fungsional | Link, tab aktif, chip terpilih, fokus input, info, grafik |
| **Kuning** | Aksen energi | Badge promo/baru, highlight angka penting, ilustrasi, status pending, poin/reward |
| **Netral** | Fondasi | Background, teks, permukaan berlapis |

**Proporsi kira-kira:** 70% netral, 15% merah, 10% biru, 5% kuning. Satu layar = satu warna paling menonjol.

### 4.2 Cara Membuat Warna Terasa Modern

- **Pakai blok warna solid yang besar**, misal header beranda berwarna `--red-500` dengan teks putih dan konten di bawahnya "naik" menimpa header dengan sudut membulat 24px. Ini lebih modern daripada header putih biasa.
- **Pakai tint (warna 50/100) sebagai background elemen**, misal ikon menu di kotak `--blue-50` dengan ikon `--blue-600`. Hasilnya lembut dan rapi, jauh dari kesan kuno.
- **Kuning untuk "kejutan kecil"**: angka saldo poin, label promo, titik notifikasi. Jangan untuk area besar.
- Teks utama jangan hitam pekat `#000`, pakai `--ink-900`.

### 4.3 Palet (Tailwind Config)

**SEMUA warna sudah dikonfigurasi di `tailwind.config.js`**. Jangan hardcode hex!

**Cara pakai:**
```jsx
// Merah (brand)
className="bg-brand"              // #E5322D
className="bg-brand-hover"        // #C9231F  
className="bg-brand-light"        // #FEF2F2
className="text-danger"           // #A11B18

// Biru (fungsional)
className="bg-link"               // #1F5FD6
className="bg-link-hover"         // #184CB0
className="bg-link-light"         // #EFF5FF
className="text-link-dark"        // #123A87

// Kuning (aksen)
className="bg-accent"             // #FFC629
className="bg-accent-light"       // #FFFBEA
className="text-accent-dark"      // #6B4E00

// Netral
className="text-ink-900"          // #1A1A1A (teks utama)
className="text-ink-700"          // #3D3D3D
className="text-ink-500"          // #6B6B6B (teks sekunder)
className="text-ink-300"          // #BDBDBD
className="border-line"           // #E8E6E3
className="bg-surface"            // #F7F6F4
className="bg-canvas"             // #FFFFFF

// Status
className="text-success"          // #16A34A
```

**CSS Variables (untuk inline style / non-Tailwind):**
```css
:root {
  --red-500: #E5322D;
  --blue-500: #1F5FD6;
  --yellow-400: #FFC629;
  --ink-900: #1A1A1A;
  --bg: #FFFFFF;
  /* ... lihat global.css untuk lengkapnya */
}
```

### 4.4 Kontras & Aksesibilitas

- Kuning tidak boleh jadi warna teks di atas putih. Untuk badge kuning, teksnya `--yellow-800`.
- Teks di atas merah/biru utama: putih.
- Kontras teks minimal 4.5:1 (WCAG AA).
- Error tidak boleh hanya mengandalkan warna merah: wajib ikon + teks jelas, pakai `--red-700` agar beda dari CTA.

### 4.5 Dark Mode

Disarankan disiapkan sejak awal lewat token. Background `#0E0F11`, surface `#17181B`, surface-2 `#202226`, warna brand sedikit lebih terang. Tetap tanpa glow.

---

## 5. Tipografi (Sumber Utama Kesan Modern)

- **Font:** `Plus Jakarta Sans` (fallback `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`).
- **Judul pakai weight 700-800 dengan letter-spacing rapat** (`-0.02em` sampai `-0.03em`). Ini kunci tampilan modern.
- Body weight 400-500, letter-spacing normal.
- Angka (saldo, harga, statistik) pakai `font-variant-numeric: tabular-nums` dan boleh ukuran besar.
- Skala (mobile):

| Token | Ukuran | Line-height | Weight | Pemakaian |
|---|---|---|---|---|
| `text-xs` | 12px | 16px | 500 | Caption, label |
| `text-sm` | 14px | 20px | 400-500 | Teks sekunder |
| `text-base` | 16px | 24px | 400 | Body, input |
| `text-lg` | 18px | 26px | 600 | Judul section |
| `text-xl` | 22px | 28px | 700 | Judul halaman |
| `text-display` | 32-40px | 1.1 | 800 | Angka besar, sapaan beranda |

- Judul section boleh pendek dan tegas: "Transaksi terakhir" dengan link "Lihat semua" di kanan.
- Sentence case, bukan Title Case Semua Kata.

---

## 6. Bentuk, Spasi, Kedalaman

- **Spasi (basis 4px):** Gunakan spacing Tailwind standar: `p-1` (4px), `p-2` (8px), `p-4` (16px), `p-6` (24px), `p-8` (32px), dst. Antar section beri jarak lega (`mb-6` atau `mb-8`). Ruang kosong itu bagian dari desain.
- Padding horizontal layar mobile: `px-4` atau `px-5`.
- **Radius (modern = membulat, konsisten):**
  - Tombol & input: `rounded-btn` (8px) - sudah dikonfigurasi di Tailwind
  - Kontainer/panel: `rounded-2xl` (16px)
  - Bottom sheet & blok yang menimpa header: `rounded-t-3xl` (24px di sudut atas)
  - Avatar, chip, badge: `rounded-full`
- **Bayangan:** tipis dan berlapis, hanya untuk elemen yang memang di atas permukaan lain:
  ```jsx
  className="shadow-sm"      // bayangan tipis
  className="shadow-float"   // bayangan melayang (custom, 0 4px 16px)
  ```
  Bayangan selalu netral (hitam transparan), tidak pernah berwarna.
- **Blur:** boleh dipakai HANYA untuk top app bar dan bottom nav yang sticky (`backdrop-blur-md` dengan `bg-white/80`), seperti iOS. Tidak untuk card atau elemen lain.

---

## 7. Layout & Pola UI Modern

### 7.1 Breakpoint (Tailwind Standard)
| Nama | Class | Lebar | Perilaku |
|---|---|---|---|
| Mobile (default) | (none) | < 768px | Satu kolom, bottom navigation |
| Tablet | `md:` | >= 768px | Konten maks ~768px di tengah atau 2 kolom |
| Desktop | `lg:` | >= 1024px | Bottom nav jadi sidebar kiri, konten maks 1200px, 2-3 kolom |

**Contoh responsive:**
```jsx
<div className="p-4 md:p-6 lg:p-8">           {/* Padding bertambah */}
<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3">  {/* Kolom bertambah */}
<div className="text-base md:text-lg lg:text-xl">  {/* Teks lebih besar */}
```

### 7.2 Pola yang WAJIB Dipakai (Ini yang Bikin Terasa Terbaru)

- **Bottom navigation** 4-5 item (mobile), ikon + label, item aktif ditandai warna + indikator pill di belakang ikon. Background blur tipis. Di desktop (`lg:`), bisa jadi sidebar kiri.
- **Header beranda berwarna brand** dengan sapaan personal ("Halo, Thomas") dalam ukuran besar, lalu konten utama naik menimpa header dengan sudut `rounded-t-3xl`.
- **Quick actions grid**: 4 kolom ikon dalam kotak tint (`bg-link-light`, `bg-brand-light`, `bg-accent-light`) dengan `rounded-2xl`, label di bawah.
- **Chip / pill filter** yang bisa di-scroll horizontal, bukan dropdown. Gunakan `rounded-full`.
- **Segmented control** untuk pindah tab di dalam halaman.
- **Bottom sheet** dengan drag handle untuk filter, pilihan, konfirmasi, dan detail singkat.
- **Carousel horizontal** dengan snap untuk promo/konten pilihan, item berikutnya terlihat sebagian sebagai petunjuk bisa digeser.
- **List modern**: avatar/ikon di kiri, judul + subjudul di tengah, nilai/status di kanan, divider tipis yang tidak menyentuh tepi kiri.
- **Search bar** berbentuk pill dengan `bg-surface`, tanpa border.
- **Sticky bottom action bar** untuk aksi utama di halaman detail/form.
- **Pull to refresh** dan **swipe action** pada list jika relevan.
- **Empty state** dengan ilustrasi flat sederhana bernuansa merah-kuning-biru, satu kalimat, satu tombol.

### 7.3 Kapan Pakai Container/Card
Boleh, dengan syarat: background `bg-canvas` di atas halaman `bg-surface` (atau sebaliknya), `rounded-2xl`, tanpa border tebal, bayangan maks `shadow-sm`. Gunakan untuk mengelompokkan informasi yang memang satu kesatuan (saldo, ringkasan pesanan, produk). Jangan membungkus setiap baris list atau setiap paragraf dengan card terpisah.

### 7.4 Pola yang Membuat Terlihat Kuno (DILARANG)
- Hamburger menu sebagai navigasi utama di mobile.
- Tabel data di layar mobile (ubah jadi list dengan card).
- `<select>` dan date picker bawaan browser tanpa styling (ganti dengan bottom sheet/picker custom).
- Header abu-abu polos dengan judul kecil di tengah.
- Border 1px abu-abu mengelilingi semua elemen.
- Sudut kotak (radius 0-4px) - minimal `rounded-lg`.
- Teks 12-13px sebagai body.
- Footer berisi banyak link di dalam aplikasi.
- Form panjang dalam satu halaman tanpa pembagian langkah.

---

## 8. Motion & Micro-interaction (Wajib, Ini Sumber Kesan Canggih)

Gunakan library **Motion** (`motion/react`, sebelumnya framer-motion). Semua animasi harus punya fungsi.

| Interaksi | Ketentuan |
|---|---|
| Tekan tombol/item | Scale ke `0.97` selama tekan, kembali dengan spring |
| Pindah halaman | Slide + fade 200-280ms, `ease: [0.32, 0.72, 0, 1]` |
| Bottom sheet | Slide dari bawah dengan spring, bisa di-drag untuk menutup |
| Tab / segmented / bottom nav | Indikator aktif bergeser halus (`layoutId`) |
| List muncul | Stagger fade-up ringan 30-40ms per item, hanya saat pertama tampil |
| Angka saldo/statistik | Count-up singkat saat pertama tampil |
| Loading | Skeleton dengan shimmer halus, bentuknya sama dengan konten asli |
| Sukses | Ikon centang animasi singkat + toast |
| Tombol submit | Berubah jadi spinner kecil di dalam tombol, tombol tidak bergeser ukuran |

- Durasi umum 150-300ms. Tidak ada animasi berulang terus-menerus.
- Hormati `prefers-reduced-motion`: matikan animasi non-esensial.

---

## 9. Komponen Dasar (Tailwind v3)

| Komponen | Ketentuan |
|---|---|
| **Button Primary** | `bg-brand hover:bg-brand-hover`, teks putih semibold, tinggi `h-12`, `rounded-btn`, full width di mobile. Pressed dengan `active:scale-95`. Satu per layar. |
| **Button Secondary** | `bg-link-light text-link-dark hover:bg-link-soft`, tanpa border. |
| **Button Tertiary** | `text-link hover:underline` tanpa background. |
| **Button Destructive** | `bg-brand-light text-danger hover:bg-brand-soft`, dengan konfirmasi bottom sheet. |
| **Input** | Tinggi `h-12`, `bg-surface`, tanpa border saat diam, `rounded-btn`. Fokus: `bg-canvas` + `ring-2 ring-link focus:outline-none`. Label di atas. Font `text-base` (16px). Tampilkan ikon di kiri bila membantu. |
| **Chip** | `rounded-full`, tinggi `h-9`, idle `bg-surface`, aktif `bg-ink-900 text-white` atau `bg-link text-white`. |
| **Badge** | `rounded-full px-2.5 py-1 text-xs font-semibold`. Kuning `bg-accent-light text-accent-dark`, biru `bg-link-light text-link-dark`, merah `bg-brand-light text-danger`. |
| **Avatar** | `rounded-full`, fallback inisial dengan background tint. |
| **Toast** | `rounded-full` gelap `bg-ink-900 text-white` di atas bottom nav, ikon + teks, slide masuk, hilang 3 detik. |
| **Skeleton** | `bg-surface` dengan shimmer (`animate-pulse`), radius mengikuti elemen asli. |

**Ikon:** satu library saja, disarankan `lucide-react` atau `phosphor-react`, stroke 1.75-2px, ukuran 20/24px. Ikon tidak pernah diganti emoji.

**Primitive:** untuk komponen kompleks (dialog, popover, tabs) boleh pakai Radix UI / shadcn/ui sebagai dasar, tapi WAJIB di-restyle mengikuti token di file ini. Jangan biarkan tampilan default shadcn.

---

## 10. Anti "AI Slop" (Tetap Berlaku)

**DILARANG:**
- Glow, neon, `box-shadow` berwarna, atau cahaya blur di belakang elemen.
- Gradient dekoratif (ungu-biru, pink-oranye), teks gradient, background blob/mesh.
- Glassmorphism di card atau konten (blur hanya boleh di app bar & bottom nav, lihat bagian 6).
- Grid "3 fitur dengan ikon di lingkaran gradient" ala template landing page.
- Emoji di mana pun: judul, tombol, navigasi, label, toast, error, empty state, konten.
- Em-dash (—) di teks UI maupun konten. Ganti dengan koma, titik dua, titik, atau tanda hubung biasa (-).
- Copywriting generik: "Revolusikan pengalaman Anda", "Solusi terbaik untuk masa depan".
- Animasi yang tidak punya fungsi (melayang, berdenyut, berputar terus, parallax).

**Ingat:** menghindari AI slop BUKAN berarti membuat tampilan polos dan kaku. Desain tetap harus kaya lewat tipografi, blok warna, ruang, dan motion.


---

## 11. Bahasa & Copywriting

- Bahasa Indonesia santai tapi sopan, sapaan "kamu" (atau sesuai keputusan pemilik project, konsisten).
- Personal dan singkat: "Halo, Thomas", "Saldo kamu", "Belum ada transaksi".
- Tombol pakai kata kerja: "Simpan", "Lanjut", "Bayar sekarang".
- Error menjelaskan solusi: "Nomor HP belum valid. Contoh: 0812xxxxxxx".
- Format `id-ID`: `Rp 25.000`, `27 Nov 2026`.
- Tanpa emoji dan tanpa em-dash, termasuk di notifikasi, seed data, teks dummy, komentar kode, pesan commit, dan dokumentasi.

---

## 12. Checklist Sebelum Menyelesaikan Halaman

**Modern & canggih**
- [ ] Judul pakai weight 700-800 dengan letter-spacing rapat (`tracking-tight`)
- [ ] Ada hierarki jelas: satu elemen besar, sisanya mendukung
- [ ] Sudut membulat konsisten (`rounded-btn`/`rounded-2xl`/`rounded-full`), tidak ada sudut kotak
- [ ] Setiap elemen yang bisa disentuh punya feedback press (`active:scale-95` atau `active:bg-...`)
- [ ] Transisi halaman, bottom sheet, dan indikator tab teranimasi halus
- [ ] Loading pakai skeleton shimmer (`animate-pulse`), bukan spinner layar penuh
- [ ] Tidak ada pola kuno (hamburger, tabel di mobile, select bawaan, border di semua elemen)

**Responsive di semua device**
- [ ] Tampil sempurna di mobile (320-767px), tablet (768-1023px), dan desktop (1024px+)
- [ ] Gunakan breakpoint Tailwind: `md:` untuk tablet, `lg:` untuk desktop
- [ ] Padding, font size, dan grid columns menyesuaikan ukuran layar
- [ ] Bottom nav berubah jadi sidebar di desktop (`lg:`)
- [ ] Touch target >= 44px di mobile, hover states berfungsi di desktop

**Bersih & manusiawi**
- [ ] Tidak ada glow, gradient dekoratif, atau glassmorphism di konten
- [ ] Tidak ada emoji dan em-dash
- [ ] Hanya satu tombol primary merah per layar
- [ ] Kuning tidak dipakai sebagai warna teks di atas putih

**Teknis (Tailwind v3)**
- [ ] Semua warna dari token Tailwind (`bg-brand`, `text-ink-900`), tidak ada hex hardcode atau `bg-[#xxx]`
- [ ] Semua radius dari token (`rounded-btn`, `rounded-sheet`, `rounded-full`)
- [ ] Ada state loading, kosong, error, dan offline
- [ ] Kontras lolos WCAG AA
- [ ] Font Plus Jakarta Sans ter-load dari `<head>` HTML

---

## 13. Common Mistakes untuk AI (JANGAN DILAKUKAN)

### ❌ Kesalahan Setup Tailwind
```jsx
// SALAH - Hardcode hex color
<div className="bg-[#E5322D]">

// SALAH - Pakai warna Tailwind default
<div className="bg-red-500 text-blue-600">

// SALAH - Inline style untuk warna yang ada tokennya
<div style={{ backgroundColor: '#E5322D' }}>

// BENAR - Pakai token dari config
<div className="bg-brand text-link">
```

### ❌ Kesalahan Responsiveness
```jsx
// SALAH - Hardcode ukuran pixel
<div className="w-[360px]">

// SALAH - Tidak responsive
<div className="grid grid-cols-3">

// BENAR - Responsive dengan breakpoint
<div className="w-full max-w-md mx-auto">
<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
```

### ❌ Kesalahan Radius
```jsx
// SALAH - Hardcode atau terlalu kecil
<button className="rounded">         // 4px, terlalu kecil
<button className="rounded-[12px]">  // hardcode

// BENAR - Pakai token
<button className="rounded-btn">     // 8px dari config
<div className="rounded-2xl">        // 16px
```

### ❌ Kesalahan Spacing
```jsx
// SALAH - Hardcode margin/padding
<div style={{ padding: '20px' }}>

// BENAR - Pakai Tailwind spacing
<div className="p-5">                // 20px
<div className="mb-6">               // 24px
```

### ❌ Upgrade Tailwind Tanpa Izin
```bash
# JANGAN upgrade ke v4!
npm install tailwindcss@latest  # ❌

# Tetap di v3.4.1
npm install -D tailwindcss@3.4.1  # ✅
```

### ✅ Contoh Komponen yang Benar
```jsx
export default function Button({ children, variant = 'primary', ...props }) {
  const variants = {
    primary: 'bg-brand hover:bg-brand-hover text-white',
    secondary: 'bg-link-light hover:bg-link-soft text-link-dark',
  };
  
  return (
    <button
      className={`
        h-12 px-6 rounded-btn font-semibold
        transition-all duration-150
        active:scale-95
        disabled:opacity-50
        ${variants[variant]}
      `}
      {...props}
    >
      {children}
    </button>
  );
}
```