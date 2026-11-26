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
| Frontend | **React.js** + Tailwind CSS + Motion (framer-motion) |
| Tipe aplikasi | **PWA (Progressive Web App)** |
| Prioritas perangkat | **Mobile-first**, tetap responsif penuh di tablet & desktop |
| Tema warna | **Merah, Kuning, Biru** (+ netral) |
| Karakter desain | **Modern, terasa canggih, ramah pengguna, terasa dibuat manusia** |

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

1. **Mobile dulu, baru melebar.** Desain layar 360-430px sebagai acuan utama.
2. **Berani di tipografi dan warna, hemat di efek.** Kesan canggih datang dari ukuran huruf yang tegas, spasi lega, dan blok warna solid, bukan dari glow.
3. **Kedalaman lewat lapisan.** Bedakan level dengan warna permukaan (`--bg`, `--surface`, `--surface-2`) dan bayangan sangat tipis, bukan border tebal.
4. **Terasa hidup.** Setiap elemen yang bisa disentuh wajib memberi feedback visual (press, hover, loading, sukses).
5. **Satu fokus per layar.** Pengguna harus tahu aksi utama dalam 3 detik.
6. **Konsisten.** Komponen dasar dibuat sekali lalu dipakai ulang.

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

### 4.3 Palet (CSS Variables)

```css
:root {
  /* Merah: brand */
  --red-50:  #FEF2F2;
  --red-100: #FDE3E3;
  --red-500: #E5322D;
  --red-600: #C9231F;
  --red-700: #A11B18;

  /* Biru: fungsional */
  --blue-50:  #EFF5FF;
  --blue-100: #DCE8FD;
  --blue-500: #1F5FD6;
  --blue-600: #184CB0;
  --blue-700: #123A87;

  /* Kuning: aksen */
  --yellow-50:  #FFFBEA;
  --yellow-100: #FFF3C2;
  --yellow-400: #FFC629;
  --yellow-500: #F2B000;
  --yellow-800: #6B4E00;

  /* Netral hangat */
  --ink-900: #16171A;
  --ink-700: #3A3C42;
  --ink-500: #6E717A;
  --ink-300: #B9BCC3;
  --line:      #ECECEE;
  --bg:        #FFFFFF;
  --surface:   #F6F6F8;   /* background halaman */
  --surface-2: #EEEEF2;   /* elemen di atas surface */

  /* Status */
  --success: #16A34A;
  --danger:  var(--red-700);
  --warning: var(--yellow-500);
  --info:    var(--blue-500);
}
```

> Nilai hex boleh disesuaikan pemilik project, tapi nama token dan perannya tetap.
> Petakan token ke Tailwind config. Jangan pakai warna default Tailwind (`purple`, `indigo`, `violet`, `slate` bawaan, dll) dan jangan hardcode hex di komponen.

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

- **Spasi (basis 4px):** 4, 8, 12, 16, 20, 24, 32, 40, 48, 64. Antar section beri jarak lega (24-32px). Ruang kosong itu bagian dari desain.
- Padding horizontal layar mobile: 16-20px.
- **Radius (modern = membulat, konsisten):**
  - Tombol & input: `12px` (atau full pill untuk tombol kecil/chip)
  - Kontainer/panel: `16px`
  - Bottom sheet & blok yang menimpa header: `24px` di sudut atas
  - Avatar, chip, badge: full
- **Bayangan:** tipis dan berlapis, hanya untuk elemen yang memang di atas permukaan lain:
  ```css
  --shadow-sm:    0 1px 2px rgba(16, 17, 20, 0.04), 0 1px 1px rgba(16, 17, 20, 0.03);
  --shadow-float: 0 8px 24px rgba(16, 17, 20, 0.08), 0 2px 6px rgba(16, 17, 20, 0.04);
  ```
  Bayangan selalu netral (hitam transparan), tidak pernah berwarna.
- **Blur:** boleh dipakai HANYA untuk top app bar dan bottom nav yang sticky (`backdrop-filter: blur(16px)` dengan background putih 80% opacity), seperti iOS. Tidak untuk card atau elemen lain.

---

## 7. Layout & Pola UI Modern

### 7.1 Breakpoint
| Nama | Lebar | Perilaku |
|---|---|---|
| Mobile (default) | < 640px | Satu kolom, bottom navigation |
| Tablet | >= 640px | Konten maks ~680px di tengah atau 2 kolom |
| Desktop | >= 1024px | Bottom nav jadi sidebar kiri, konten maks 1200px, boleh layout 2-3 kolom |

### 7.2 Pola yang WAJIB Dipakai (Ini yang Bikin Terasa Terbaru)

- **Bottom navigation** 4-5 item, ikon + label, item aktif ditandai warna + indikator pill di belakang ikon. Background blur tipis.
- **Header beranda berwarna brand** dengan sapaan personal ("Halo, Thomas") dalam ukuran besar, lalu konten utama naik menimpa header dengan sudut 24px.
- **Quick actions grid**: 4 kolom ikon dalam kotak tint (`--blue-50`, `--red-50`, `--yellow-50`) radius 16px, label di bawah.
- **Chip / pill filter** yang bisa di-scroll horizontal, bukan dropdown.
- **Segmented control** untuk pindah tab di dalam halaman.
- **Bottom sheet** dengan drag handle untuk filter, pilihan, konfirmasi, dan detail singkat.
- **Carousel horizontal** dengan snap untuk promo/konten pilihan, item berikutnya terlihat sebagian sebagai petunjuk bisa digeser.
- **List modern**: avatar/ikon di kiri, judul + subjudul di tengah, nilai/status di kanan, divider tipis yang tidak menyentuh tepi kiri.
- **Search bar** berbentuk pill dengan background `--surface-2`, tanpa border.
- **Sticky bottom action bar** untuk aksi utama di halaman detail/form.
- **Pull to refresh** dan **swipe action** pada list jika relevan.
- **Empty state** dengan ilustrasi flat sederhana bernuansa merah-kuning-biru, satu kalimat, satu tombol.

### 7.3 Kapan Pakai Container/Card
Boleh, dengan syarat: background `--bg` di atas halaman `--surface` (atau sebaliknya), radius 16px, tanpa border tebal, bayangan maks `--shadow-sm`. Gunakan untuk mengelompokkan informasi yang memang satu kesatuan (saldo, ringkasan pesanan, produk). Jangan membungkus setiap baris list atau setiap paragraf dengan card terpisah.

### 7.4 Pola yang Membuat Terlihat Kuno (DILARANG)
- Hamburger menu sebagai navigasi utama di mobile.
- Tabel data di layar mobile (ubah jadi list).
- `<select>` dan date picker bawaan browser tanpa styling (ganti dengan bottom sheet/picker custom).
- Header abu-abu polos dengan judul kecil di tengah.
- Border 1px abu-abu mengelilingi semua elemen.
- Sudut kotak (radius 0-4px).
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

## 9. Komponen Dasar

| Komponen | Ketentuan |
|---|---|
| **Button Primary** | `--red-500`, teks putih semibold, tinggi 52px (mobile), radius 12px, full width di mobile. Pressed `--red-600` + scale. Satu per layar. |
| **Button Secondary** | Background `--blue-50`, teks `--blue-600`, tanpa border. |
| **Button Tertiary** | Teks `--blue-600` tanpa background. |
| **Button Destructive** | Background `--red-50`, teks `--red-700`, dengan konfirmasi bottom sheet. |
| **Input** | Tinggi 52px, background `--surface-2`, tanpa border saat diam, radius 12px. Fokus: background putih + ring 2px `--blue-500`. Label di atas. Font 16px. Tampilkan ikon di kiri bila membantu. |
| **Chip** | Pill, tinggi 36px, idle `--surface-2`, aktif `--ink-900` teks putih atau `--blue-500` teks putih. |
| **Badge** | Pill kecil. Kuning `--yellow-100`/`--yellow-800`, biru `--blue-50`/`--blue-700`, merah `--red-50`/`--red-700`. |
| **Avatar** | Bulat, fallback inisial dengan background tint. |
| **Toast** | Pill gelap `--ink-900` di atas bottom nav, ikon + teks, slide masuk, hilang 3 detik. |
| **Skeleton** | `--surface-2` dengan shimmer, radius mengikuti elemen asli. |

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
- [ ] Judul pakai weight 700-800 dengan letter-spacing rapat
- [ ] Ada hierarki jelas: satu elemen besar, sisanya mendukung
- [ ] Sudut membulat konsisten (12/16/24px), tidak ada sudut kotak
- [ ] Setiap elemen yang bisa disentuh punya feedback press
- [ ] Transisi halaman, bottom sheet, dan indikator tab teranimasi halus
- [ ] Loading pakai skeleton shimmer, bukan spinner layar penuh
- [ ] Tidak ada pola kuno (hamburger, tabel di mobile, select bawaan, border di semua elemen)

**Bersih & manusiawi**
- [ ] Tidak ada glow, gradient dekoratif, atau glassmorphism di konten
- [ ] Tidak ada emoji dan em-dash
- [ ] Hanya satu tombol primary merah per layar
- [ ] Kuning tidak dipakai sebagai warna teks di atas putih

**Teknis**
- [ ] Tampil baik di 360px, 768px, dan 1280px
- [ ] Touch target >= 44px, input font >= 16px
- [ ] Ada state loading, kosong, error, dan offline
- [ ] Semua warna dari token, tidak ada hex hardcode
- [ ] Kontras lolos WCAG AA, `prefers-reduced-motion` dihormati