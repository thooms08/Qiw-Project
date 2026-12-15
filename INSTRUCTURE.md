# INSTRUCTURE.md — Sesi Login 30 Hari dan Landing Page QIW

Instruksi untuk AI Agent agar membangun **dua fitur** pada platform QIW:

1. **Sesi login 30 hari** (session cookie, bukan token di localStorage) sehingga pengguna tidak perlu login ulang, dengan aturan khusus **browser vs PWA**.
2. **Landing page** interaktif dengan **Three.js**, plus **tombol pasang PWA**.

> Fokus hanya pada dua fitur ini. Jangan mengubah fitur lain kecuali yang harus disesuaikan karena pergantian autentikasi (bagian 1.4).
> **Hemat token:** baca hanya file yang relevan, ubah seperlunya, jangan refaktor atau menulis ulang file besar tanpa alasan.

---

## 0. Aturan Wajib

1. Baca `STYLE.md`, `STRUCTURE.md`, folder `.agents/`, dan laporan sebelumnya (`REPORT.md`, `API.md`). Pelajari kode autentikasi, penjaga rute, dan berkas PWA (`manifest.json`, `sw.js`, `pwa.js`) yang **sudah ada**, lalu pakai ulang.
2. Seluruh tampilan wajib mengikuti `STYLE.md`. Tanpa error di console browser maupun log Laravel.
3. Aturan lama tetap berlaku (validasi di backend, data privat tetap privat, secret tidak bocor).
4. **Kerjakan berurutan:** Fitur 1 dulu, lalu Fitur 2. Commit terpisah per fitur setelah lolos uji. **Jangan push atau merge ke `main` kecuali diminta.**
5. Setelah selesai, tulis **hasil akhir di `REPORT.md`** (bagian 4).

---

## 1. Fitur 1 — Sesi Login 30 Hari dan Aturan PWA

### 1.1 Perilaku yang Diinginkan

| Kondisi | Browser | PWA (standalone) |
|---|---|---|
| Sudah login (sesi masih sah) | Langsung ke dashboard sesuai peran | Langsung ke dashboard |
| Belum login atau sudah logout | **Landing page** | **Langsung form login** (tanpa landing page) |

Berlaku di komputer maupun ponsel. Dashboard per peran: Customer ke beranda Customer, Mitra ke dashboard Mitra (Mitra pending atau ditolak ke halaman statusnya), Admin ke panel Admin bila ada.

### 1.2 Sesi Berbasis Cookie (Sanctum Mode SPA)
- Gunakan **session cookie** dengan **umur 30 hari sejak aktivitas terakhir** (dapat dikonfigurasi), tidak habis saat browser ditutup. Cookie `HttpOnly`, `Secure`, dan `SameSite` yang sesuai.
- **Hapus pemakaian token Bearer yang disimpan di localStorage atau sessionStorage** dan gantikan dengan cookie sesi dan perlindungan CSRF (frontend mengambil cookie CSRF dan mengirim kredensial pada setiap permintaan).
- **Syarat wajib: frontend dan API harus satu situs yang sama** (cookie tidak terkirim lintas situs). **Periksa dulu cara frontend dan backend diakses lewat ngrok.** Rekomendasi: layani keduanya dari **satu domain** (API di jalur `/api` melalui proksi). Atur domain stateful, domain cookie sesi, dan CORS dengan **daftar asal yang eksplisit (tanpa wildcard bersama kredensial)**. **Bila tidak bisa disatukan, berhenti dan laporkan.** Jangan turun ke localStorage.
- **Login:** buat ulang ID sesi saat login. **Logout:** hapus sesi di server, bersihkan state frontend, dan sinkronkan ke tab lain (misalnya BroadcastChannel). **Ganti password** menutup sesi di perangkat lain.
- Login Google yang sudah ada diarahkan membuat sesi yang sama, **tanpa token di URL**.

### 1.3 Pemulihan Sesi dan Pengalihan
- Saat aplikasi dibuka, frontend memanggil endpoint data pengguna. Selama pengecekan tampilkan **layar pemuatan**, jangan sempat menampilkan landing atau login lalu berpindah. Bila sah, alihkan ke dashboard sesuai peran. Bila 401, bersihkan state dan ke login.
- **Landing, login, dan register** mengalihkan pengguna yang sudah login ke dashboard-nya. Penjaga rute berdasarkan peran di frontend, dan **backend tetap penentu** lewat policy.
- Pengalihan setelah login (parameter tujuan) hanya untuk **jalur internal** (cegah open redirect).
- **Deteksi PWA:** media query `display-mode: standalone` ditambah `navigator.standalone` (iOS). Setelah logout, **PWA langsung ke form login** dan **browser ke landing page**.

### 1.4 Penyesuaian dan Pengamanan
- Sesuaikan yang bergantung pada autentikasi lalu uji ulang: **autentikasi channel realtime (chat dan notifikasi)**, **penyajian berkas privat**, login Google, halaman status Mitra, dan register. Webhook pembayaran tidak terpengaruh.
- **Rate limiting** pada login. Pesan gagal login tidak membedakan email dan password. Mode debug **nonaktif** di lingkungan publik, dan respons error tidak membocorkan jejak kode atau path.
- **Service worker tidak boleh menyimpan di cache** panggilan API, autentikasi, halaman pembayaran, dan berkas privat.
- Pengguna yang sedang login dengan cara lama diminta login sekali lagi. Tangani dengan mulus dan catat di laporan.

---

## 2. Fitur 2 — Landing Page

### 2.1 Aturan
- Halaman publik di alamat utama untuk pengunjung **browser yang belum login**. Tujuannya informatif dan mengarahkan ke **Masuk, Daftar (Customer atau Mitra), dan Pasang Aplikasi**.
- **Ikuti `STYLE.md` sepenuhnya.** **Hanya 3 sampai 4 bagian termasuk hero dan footer.** Responsif (mobile-first), cepat, dan aksesibel.
- **Hindari tampilan generik:** tanpa gradasi dan bola kabur generik, kalimat klise, emoji sebagai ikon, tiga kartu fitur identik, **statistik atau testimoni palsu**, dan lorem ipsum. Pakai **teks konkret berbahasa Indonesia dari fakta aplikasi** dan hierarki visual yang jelas. **Jangan mengarang angka, alamat, telepon, atau email.**

### 2.2 Bagian (Maksimal 4)
1. **Hero:** nilai utama (jasa harian terdekat, harga diketahui di awal, bayar DP 40% atau tunai), tombol **Masuk**, **Daftar**, **Pasang Aplikasi**, dan adegan Three.js.
2. **Cara kerja dan layanan:** empat langkah (cari terdekat, pesan dengan estimasi biaya, Mitra datang dan bekerja, selesai dengan bukti foto lalu ulasan) dan **tiga tingkat layanan beserta jenisnya** (Umum: kuli bangunan, kuli serabutan, kuli angkut. Menengah: perawatan dan pelayanan, supir kendaraan, servis elektronik dan mesin. Tinggi: kesehatan dan pelayanan, teknologi dan pemrograman, manajemen dan akuntansi).
3. **Aman dan untuk Mitra:** verifikasi identitas (KTP dan selfie, ditinjau admin), DP ditahan platform, bukti foto, rating dan ulasan, ajakan menjadi Mitra, dan **pratinjau aplikasi** dari `desktop.png` dan `mobile.png` dengan tombol Pasang Aplikasi.
4. **Footer:** tautan Masuk, Daftar, Syarat dan Ketentuan, dan info netral.

### 2.3 Three.js
- Adegan **bermakna** (pencarian jasa berbasis lokasi), misalnya papan peta bergaya dengan titik Customer dan beberapa titik Mitra yang **bereaksi terhadap pointer atau sentuhan**. Warna dan gaya dari `STYLE.md`.
- **Wajib:** muat **malas (lazy) dan pecah kode** agar tidak membebani dashboard dan PWA. Batasi rasio piksel. Hentikan render saat tidak terlihat. **Bersihkan sumber daya (dispose)**. Hormati `prefers-reduced-motion`. Sediakan **cadangan statis** bila WebGL tidak tersedia. Teks dan tombol hero tidak boleh menunggu adegan. Stabil di ponsel dan tidak menghalangi gulir.

---

## 3. Tombol Pasang PWA

- **Prasyarat:** periksa `manifest.json`, `sw.js`, dan `pwa.js` yang ada. Bila belum lengkap, lengkapi seperlunya dengan nama berkas itu.
- **Chromium (Android dan desktop):** tangkap `beforeinstallprompt` **sedini mungkin di `pwa.js`** (bisa terjadi sebelum landing dimuat), tampilkan tombol **"Pasang Aplikasi"**, panggil prompt saat diklik, dan sembunyikan setelah `appinstalled`.
- **Safari iOS:** tidak ada prompt otomatis, jadi tombol membuka **panduan singkat** (Bagikan lalu Tambah ke Layar Utama).
- **Sudah terpasang atau mode standalone:** sembunyikan tombol. **Peramban tidak mendukung:** sembunyikan tanpa error.
- **Screenshot:** cari `desktop.png` dan `mobile.png` di project (jangan membuat gambar palsu, laporkan bila tidak ada). Daftarkan di `manifest.json` pada `screenshots` dengan `form_factor` **wide** (desktop) dan **narrow** (mobile), lengkap `sizes`, `type`, dan `label`. Periksa ukuran terhadap syarat peramban. Bila tidak memenuhi, laporkan dan buat salinan yang memenuhi **tanpa menimpa berkas asli**. Pakai gambar yang sama (versi dioptimalkan) di bagian pratinjau landing.

---

## 4. Pengujian, Laporan, dan Checklist

**Uji minimal:**
- Login lalu tutup dan buka lagi aplikasi (browser dan PWA, komputer dan ponsel): langsung ke dashboard sesuai peran, tanpa kilatan layar. Sesi bertahan sesuai 30 hari (uji dengan menurunkan umur sesi sementara).
- Logout: browser ke landing page, PWA ke form login. Logout tersinkron ke tab lain. Ganti password menutup sesi lain.
- Permintaan tanpa CSRF, dari asal tidak terdaftar, atau tanpa sesi ditolak. Pengguna tidak bisa membuka halaman peran lain.
- Chat dan notifikasi realtime, berkas privat, login Google, order, dan pembayaran tetap berfungsi.
- Landing: 3 sampai 4 bagian, isi nyata, adegan Three.js interaktif dan lancar, cadangan statis dan mode gerak berkurang berfungsi, dashboard tidak melambat.
- Tombol pasang: berfungsi di Chromium, panduan di iOS, hilang saat standalone, dan dialog pemasangan memuat screenshot.
- Regresi fitur lain, tanpa error di console browser maupun log Laravel.

**`REPORT.md` (wajib, berisi hasil akhir):** tabel status tiap butir (selesai, sebagian, atau ditunda dengan alasan), hash commit, **topologi akses dan konfigurasi cookie akhir**, daftar file baru dan yang diubah, dampak ke fitur lain, hasil pengujian, konsep adegan Three.js dan ukuran paketnya, hasil audit PWA, serta keterbatasan. **Tanpa rahasia atau data pribadi asli.**

**Checklist:**
- [ ] Sesi cookie 30 hari (`HttpOnly`, `Secure`, `SameSite`), tanpa token di localStorage, dengan CSRF dan CORS daftar putih.
- [ ] Frontend dan API satu situs (atau dilaporkan bila tidak bisa).
- [ ] Pengguna login langsung ke dashboard sesuai peran. Setelah logout: landing di browser, form login di PWA.
- [ ] Realtime, berkas privat, Google, order, dan pembayaran tetap berfungsi.
- [ ] Landing 3 sampai 4 bagian sesuai `STYLE.md`, isi nyata, Three.js interaktif dengan lazy load dan cadangan.
- [ ] Tombol pasang PWA berfungsi dan screenshot terdaftar di manifest.
- [ ] Fitur lain tidak terganggu, tanpa push atau merge ke `main`.
- [ ] `REPORT.md` berisi hasil akhir.