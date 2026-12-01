# INSTRUCTURE.md — Instruksi untuk AI Agent

Dokumen ini adalah instruksi pengembangan fitur **sisi Customer** pada platform jasa harian on-demand (marketplace Customer ↔ Mitra). Cakupan tahap ini: **halaman beranda setelah login, pencarian katalog layanan, halaman daftar katalog, dan halaman detail katalog.**

QIW

Tahap ini **harus berhenti di katalog**. Fitur pemesanan, pembayaran, chat, dan lainnya dikerjakan di tahap berikutnya.

---

## 0. Aturan Wajib Sebelum Mulai Coding

1. **Baca dulu seluruh file yang dilampirkan di chat/perintah ini**, termasuk dokumen deskripsi proyek (latar belakang, fitur, ruang lingkup, pemangku, risiko, solusi, teknologi).
2. **Pelajari struktur dan isi project yang sudah ada secara langsung** (backend, frontend, komponen, routing, konvensi penamaan, skill AI yang sudah terpasang). Jangan berasumsi struktur folder; ikuti apa yang sudah ada.
3. **Ikuti seluruh aturan visual di `STYLE.md`** (warna, tipografi, spacing, komponen, gaya kartu, dsb.). Jangan membuat gaya sendiri yang bertentangan.
4. Ikuti konvensi kode dan skill AI yang sudah ada di project sebagai acuan utama.
5. **Fitur harus berjalan lancar tanpa error sedikit pun** (tidak ada error di console browser, error API, error migrasi, maupun error seeder). Uji alur dari awal sampai akhir sebelum menyatakan selesai.
6. **Setelah seluruh pengembangan selesai, wajib membuat file `REPORT.md`** sebagai laporan pekerjaan (aturan lengkap di bagian 7). Pekerjaan dianggap belum selesai sebelum laporan ini dibuat.

---

## 1. Konteks Proyek (Ringkas)

- **Platform:** web responsif + aplikasi mobile; saat ini dikerjakan sebagai web responsif.
- **Aktor:** Customer (pemesan), Mitra (penyedia jasa), Admin (verifikasi & pengelola).
- **Teknologi:**
  - Backend: PHP, Laravel 13, REST API, Sanctum
  - Database: MySQL
  - Frontend: React.js, React Router, TailwindCSS, Vite
- **Arsitektur:** frontend (React) berkomunikasi dengan backend lewat REST API, sehingga backend hanya menyediakan endpoint JSON.

---

## 2. Kategori & Jenis Layanan

Ada **3 tingkat kategori** berdasarkan tingkat risiko. Setiap kategori memiliki **jenis layanan** dan **syarat bukti** bagi Mitra yang mendaftar. Struktur ini harus tercermin di database, seeder, dan filter di frontend. Penamaan boleh disempurnakan agar lebih baik dan konsisten.

### 2.1 Kategori Umum (Risiko Rendah)

Jasa kerja kasar/harian skala rumahan atau proyek biasa.

| Jenis Layanan | Contoh Pekerjaan |
|---|---|
| **Kuli Bangunan** | Pembangunan rumah, kontrakan, sekolah, dan proyek biasa (bukan proyek besar) |
| **Kuli Serabutan** (kuli suruh) | Tukang kebun, tukang cuci, tukang setrika, penggali kubur, dan pekerjaan serba tukang lainnya |
| **Kuli Angkut** | Angkut barang di pasar, angkut barang di rumah, dan pekerjaan serba angkut |

- **Syarat bukti Mitra:** minimal **3 foto** dan minimal **1 video (durasi minimal 15 detik)**. Semuanya **wajib**.
- **Verifikasi admin:** **tidak diperlukan**. Status otomatis tervalidasi.

### 2.2 Kategori Menengah (Risiko Menengah)

| Jenis Layanan | Contoh Pekerjaan |
|---|---|
| **Perawatan & Pelayanan** | Makeup, perias artis, dekorator, dan sejenisnya |
| **Supir Kendaraan** | Supir pribadi, supir motor, dan sejenisnya |
| **Servis Elektronik & Mesin** | Servis kipas angin, TV, kulkas, AC, dan sejenisnya |

- **Syarat bukti Mitra:** minimal **4 foto**, **1 bukti sertifikasi** (SIM, sertifikat mengemudi, sertifikat keahlian, surat pengakuan bermaterai, dsb.), dan minimal **1 video (durasi minimal 15 detik)**. Semuanya **wajib**.
- **Verifikasi admin:** **wajib**. Admin memeriksa sertifikasi.

### 2.3 Kategori Berisiko Tinggi

| Jenis Layanan | Contoh Pekerjaan |
|---|---|
| **Kesehatan & Pelayanan** | Baby sitter, pijat, spesialis kebugaran, instruktur yoga, instruktur gym |
| **Teknologi & Pemrograman** | Servis CCTV, servis handphone, servis laptop, pengembang server, software developer, dan jenis IT lainnya |
| **Manajemen & Akuntansi** | Akuntan paruh waktu, penyusun berkas paruh waktu, konsultan bisnis, dan sejenisnya |

> Catatan: kategori ini memiliki **3 jenis layanan** (bukan 4).

- **Syarat bukti Mitra:** minimal **5 foto**, **2 bukti sertifikasi** (portofolio, sertifikat, tanda pengakuan, dsb.), dan minimal **2 video (masing-masing durasi minimal 15 detik)**. Semuanya **wajib**.
- **Verifikasi admin:** **wajib**. Admin memeriksa sertifikasi **dan** seluruh bukti (foto & video).

### 2.4 Dampak ke Katalog

- Hanya layanan Mitra yang **sudah tervalidasi** yang tampil di katalog Customer.
- Kategori Umum otomatis tervalidasi. Kategori Menengah dan Tinggi hanya tampil bila disetujui admin.
- Tampilkan lencana/penanda yang jelas di kartu dan detail bahwa Mitra sudah terverifikasi, sesuai gaya di `STYLE.md`.

---

## 3. Data Dummy (Seeder) — Kerjakan Lebih Dulu

Sebelum membangun frontend, buat dulu data dummy lewat **seeder** agar fitur bisa diuji:

- Seeder untuk **kategori** dan **jenis layanan** sesuai bagian 2.
- Seeder untuk **Mitra** (beberapa akun), lengkap dengan profil, foto, rating, dan lokasi (koordinat latitude/longitude di sekitar area yang realistis, tersebar agar fitur jarak terlihat nyata).
- Seeder untuk **layanan/katalog** dalam jumlah cukup di setiap jenis layanan (minimal beberapa per jenis) dengan variasi harga, satuan tarif, rating, dan jumlah ulasan.
- Seeder untuk **ulasan** dummy agar rating dan daftar ulasan di halaman detail terisi.
- Seeder untuk **Customer** dummy agar bisa login dan menguji beranda.
- Status verifikasi dummy: Kategori Umum otomatis tervalidasi. Untuk Kategori Menengah dan Tinggi, set sebagian besar **disetujui** agar muncul di katalog, dan sisakan beberapa berstatus **menunggu** untuk membuktikan bahwa layanan yang belum disetujui **tidak** muncul.
- **Gambar:** ambil dari internet (gunakan URL gambar publik yang stabil dan relevan dengan jenis jasa). Pastikan semua URL valid dan ada gambar cadangan (fallback) bila gagal dimuat.
- Seeder harus bisa dijalankan berulang tanpa error (idempoten atau aman dijalankan dengan refresh database).

---

## 4. Instruksi Backend

Kamu **boleh menambah** migrasi, model, controller, dan route API baru sesuai kebutuhan. Prinsip:

- Gunakan konvensi Laravel dan pola yang sudah ada di project.
- Semua endpoint melalui **REST API** dan dilindungi **Sanctum** bila memerlukan autentikasi Customer.
- Gunakan **slug** (unik) sebagai pengenal layanan di endpoint detail. **Jangan** gunakan id atau UUID di URL publik.
- Gunakan validasi request, resource/transformer JSON yang konsisten, pagination, dan penanganan error yang rapi (kode status HTTP tepat, pesan jelas).
- Hindari query N+1 (gunakan eager loading) dan tambahkan index pada kolom yang sering dicari (slug, kategori, jenis, lokasi, rating, status).
- Endpoint yang dibutuhkan (nama bebas mengikuti konvensi project):
  - Data beranda (kategori, jenis layanan, rekomendasi/layanan unggulan, layanan terdekat).
  - Daftar katalog dengan **filter** (kategori, jenis layanan, jarak, rentang harga, rating), **pengurutan** (terdekat, termurah, rating tertinggi, terpopuler), dan **pagination**.
  - **Pencarian** katalog (mendukung kata kunci, dan dipakai oleh fitur AJAX di frontend).
  - **Detail layanan berdasarkan slug**, termasuk data Mitra, galeri, rincian tarif, rating, dan ulasan.
- Perhitungan jarak berdasarkan koordinat Customer (dikirim dari frontend) terhadap koordinat Mitra. Bila lokasi tidak diizinkan, endpoint tetap berfungsi tanpa jarak.

### 4.1 Model Tarif yang Dinamis

Biaya harus **sangat dinamis**:

- Setiap layanan memiliki tarif dengan **satuan waktu**: **per menit, per jam, atau per hari**.
- Sistem harus mampu **mengonversi dan menghitung estimasi** biaya ke satuan lain (misalnya tarif per jam ditampilkan juga sebagai estimasi per hari atau per menit) dengan aturan konversi yang jelas dan konsisten.
- Simpan data tarif sedemikian rupa sehingga mudah dihitung ulang di backend maupun frontend (misalnya tarif dasar, satuan, dan minimal durasi bila ada).
- Estimasi biaya selalu ditampilkan **sebelum** pesanan (transparan), sesuai prinsip platform.

---

## 5. Instruksi Frontend

### 5.1 Prinsip Umum

- Gunakan dan manfaatkan **komponen global yang sudah ada** di project agar bisa dipakai ulang di seluruh aplikasi. Bila perlu komponen baru yang bersifat umum, buat sebagai komponen global yang reusable.
- Setiap peran pengguna memiliki **beranda masing-masing**. Buat **beranda Customer** pada area khusus Customer (bukan dicampur ke area lain), lalu hubungkan melalui routing/`App.jsx` sesuai pola yang ada.
- Patuhi `STYLE.md` untuk seluruh tampilan.
- Tampilan harus **responsif** (mobile-first), dan nyaman di desktop.
- Sediakan **loading state (skeleton), empty state, dan error state** yang rapi di setiap halaman yang mengambil data.

### 5.2 Beranda Customer (Setelah Login)

1. **Popup izin lokasi**
   - Saat Customer membuka beranda, tampilkan popup yang meminta izin akses lokasi (geolocation) dengan penjelasan manfaatnya (mencari mitra terdekat).
   - Tangani semua kondisi: diizinkan, ditolak, tidak didukung, dan timeout. Bila ditolak, aplikasi tetap bisa dipakai (tanpa urutan/jarak terdekat) dan Customer bisa mengaktifkan lagi nanti.
   - Jangan menampilkan popup berulang-ulang secara mengganggu; ingat pilihan Customer.

2. **Menu grid beranda**
   - Berikan **rekomendasi grid menu yang paling cocok** untuk beranda sesuai project ini, lalu implementasikan. Dasarkan pada kategori dan jenis layanan di bagian 2 (misalnya grid berisi kategori/jenis jasa dengan ikon yang jelas, plus akses cepat seperti layanan terdekat, terpopuler, dan rating tertinggi).
   - Jelaskan singkat alasan pemilihan grid tersebut di ringkasan akhir pekerjaan.

3. **Perbaiki navigasi agar sesuai project**
   - **Mobile:** perbaiki *bottom bar* sehingga menu yang muncul relevan dengan kebutuhan Customer pada platform ini (jumlah menu ringkas, ikon jelas, penanda menu aktif).
   - **Desktop:** gunakan *top bar* (atau pola yang lebih relevan) dengan menu yang sama relevannya.
   - Menu yang belum tersedia di tahap ini (misalnya pesanan, chat, akun) boleh ditampilkan sebagai placeholder yang rapi dan tidak menimbulkan error.

4. **Bagian konten beranda lainnya** yang relevan (misalnya layanan terdekat, rekomendasi, dan layanan populer) menggunakan kartu katalog yang sama dengan halaman katalog.

### 5.3 Pencarian (AJAX, Halaman Baru)

- Pencarian harus menggunakan **AJAX** (pengambilan data asinkron tanpa reload halaman) dengan praktik yang baik: *debounce* input, pembatalan request lama, indikator loading, dan penanganan hasil kosong.
- Pencarian dibuka pada **halaman baru yang khusus** (bukan sekadar kolom pencarian yang menimpa beranda).
- Dukung saran/hasil langsung saat mengetik, dan sinkronkan kata kunci dengan URL agar bisa dibagikan dan tombol kembali browser berfungsi.
- Hasil pencarian menggunakan kartu katalog yang sama.

### 5.4 Halaman Daftar Katalog

Buat halaman khusus yang menampilkan **kartu-kartu katalog layanan**. Setiap kartu menampilkan:

- **Gambar** layanan (dari data dummy; sertakan fallback bila gambar gagal dimuat).
- Nama layanan, nama Mitra, jenis/kategori, serta penanda verifikasi.
- **Jarak** dari Customer (bila lokasi diizinkan).
- **Biaya yang dinamis**: tampilkan tarif beserta satuannya, dan sediakan cara agar Customer bisa **melihat estimasi biaya dalam satuan per menit, per jam, atau per hari** (misalnya pemilih satuan pada kartu atau pada seluruh daftar). Perhitungan harus akurat dan konsisten dengan model tarif di bagian 4.1.
- **Rating** (bintang dan jumlah ulasan).

Fitur halaman:

- **Filter**: kategori, jenis layanan, jarak, rentang harga, rating.
- **Urutkan**: terdekat, termurah, rating tertinggi, terpopuler.
- **Pagination** atau *infinite scroll* yang stabil.
- Seluruh pemfilteran/pengurutan memanggil API (bukan data statis).
- Klik kartu membawa Customer ke halaman detail menggunakan **slug**.

### 5.5 Halaman Detail Katalog

- Rujuk **referensi desain halaman detail katalog/produk jasa yang umum dan baik di internet** (marketplace jasa/on-demand), lalu sesuaikan dengan `STYLE.md` dan kebutuhan project ini.
- Tampilkan secara lengkap, misalnya:
  - Galeri foto (dan video bukti bila relevan).
  - Nama layanan, kategori/jenis, deskripsi, dan area layanan.
  - Profil singkat Mitra, status verifikasi, pengalaman, jumlah pekerjaan selesai.
  - **Rincian dan kalkulator estimasi biaya** yang dinamis: Customer memilih satuan (menit/jam/hari) dan durasi, lalu melihat estimasi total secara langsung.
  - Rating, ringkasan distribusi bintang, dan daftar ulasan.
  - Informasi kebijakan penting (biaya tambahan harus disetujui lewat aplikasi, kebijakan pembatalan) sebagai informasi, bukan fitur yang dibangun sekarang.
  - Tombol aksi (misalnya "Pesan Sekarang") boleh ditampilkan sebagai placeholder tanpa memicu error, karena fitur pemesanan belum dibangun pada tahap ini.
- **URL detail wajib memakai slug**, bukan id atau UUID. Tangani slug tidak ditemukan dengan halaman *not found* yang rapi.

---

## 6. Batasan Tahap Ini

- Selesai sampai **katalog** (beranda, pencarian, daftar katalog, detail katalog). Jangan membangun pemesanan, pembayaran, chat, SOS, dan fitur lain dulu.
- Jangan mengubah gaya di luar `STYLE.md`.
- Jangan merusak fitur yang sudah ada di project.

---

## 7. Laporan Akhir — Wajib Membuat `REPORT.md`

Setelah seluruh pengembangan **dan pengujian** selesai, AI Agent **wajib membuat file `REPORT.md`** di root project sebagai laporan pekerjaan. Laporan harus jujur, akurat, dan sesuai kondisi kode sebenarnya (bukan sekadar rencana). Tulis dalam Bahasa Indonesia yang jelas agar bisa dipahami pengembang lain tanpa membaca seluruh kode.

### 7.1 Isi Minimal Laporan

1. **Ringkasan Pekerjaan**
   - Gambaran singkat apa yang dikerjakan pada tahap ini dan tujuannya.
   - Status akhir: apa yang sudah selesai, sebagian, atau belum dikerjakan.

2. **Daftar Perubahan Lengkap**
   Pisahkan dengan jelas antara yang **dibuat baru** dan yang **diubah**, untuk setiap bagian berikut (bila ada):
   - Migrasi database (tabel/kolom/index yang ditambah atau diubah).
   - Model dan relasinya.
   - Controller, request/validasi, dan resource/transformer.
   - Route API (method, path, kegunaan, apakah memerlukan autentikasi).
   - Seeder dan data dummy (apa saja yang diisi dan jumlahnya).
   - Komponen frontend (global maupun khusus), halaman, routing, dan layanan pemanggil API.
   - File konfigurasi atau dependensi yang ditambah/diubah.

   Untuk **setiap item**, tuliskan:
   - Nama/path file (agar mudah dilacak).
   - Status: **baru** atau **diubah**.
   - **Penjelasan**: apa fungsinya, mengapa dibuat/diubah, dan bagaimana cara kerjanya secara singkat.
   - Untuk file yang diubah: apa yang berubah dibanding sebelumnya dan alasannya.

3. **Penjelasan Fitur per Bagian**
   Jelaskan cara kerja setiap fitur yang dibangun: popup izin lokasi, grid beranda, navigasi (bottom bar & top bar), pencarian AJAX, halaman daftar katalog, filter/urutan, perhitungan biaya dinamis (menit/jam/hari), dan halaman detail berbasis slug.

4. **Keputusan Desain & Alasan**
   - Alasan memilih grid menu beranda tersebut.
   - Alasan pemilihan struktur data, model tarif, dan pendekatan teknis penting lainnya.
   - Asumsi yang diambil bila ada instruksi yang kurang jelas.

5. **Struktur Data & Kontrak API**
   - Ringkasan skema tabel yang relevan beserta relasinya.
   - Daftar endpoint beserta contoh parameter dan contoh bentuk respons.

6. **Data Dummy**
   - Daftar kategori dan jenis layanan yang di-seed, jumlah Mitra/layanan/ulasan, serta akun dummy (email/kredensial dummy) yang bisa dipakai untuk uji coba.
   - Sumber gambar yang dipakai dan mekanisme fallback-nya.

7. **Cara Menjalankan & Menguji**
   - Langkah menjalankan migrasi, seeder, backend, dan frontend.
   - Skenario pengujian yang sudah dilakukan beserta hasilnya (misalnya: izin lokasi diizinkan/ditolak, pencarian dengan hasil dan tanpa hasil, filter, ganti satuan biaya, slug tidak ditemukan, layanan belum diverifikasi tidak muncul).
   - Hasil pengecekan error (console browser, log Laravel, respons API).

8. **Kepatuhan terhadap Instruksi**
   - Tabel atau daftar centang yang mencocokkan setiap poin di dokumen `INSTRUCTURE.md` dengan hasil pekerjaan (selesai/sebagian/tidak) disertai catatan.

9. **Keterbatasan, Masalah Diketahui, dan Saran Lanjutan**
   - Hal yang belum sempurna, risiko teknis, dan utang teknis yang tersisa.
   - Rekomendasi untuk tahap berikutnya (misalnya pemesanan, pembayaran, chat, verifikasi admin).

### 7.2 Aturan Penulisan Laporan

- Laporan harus mencerminkan **kondisi nyata** project. Jangan mencantumkan fitur yang tidak benar-benar dibuat atau belum teruji sebagai "selesai".
- Bila ada bagian yang gagal, tidak sempat dikerjakan, atau menyimpang dari instruksi, **sebutkan terus terang** beserta alasannya.
- Gunakan format Markdown yang rapi (judul bertingkat, tabel, dan blok kode untuk contoh) sehingga mudah dibaca.
- Jangan menyertakan rahasia (password asli, token, atau isi file `.env`). Untuk akun dummy cukup kredensial dummy.

---

## 8. Checklist Penerimaan (Harus Lolos Semua)

- [ ] Semua file lampiran, `STYLE.md`, dan struktur project yang ada sudah dibaca dan diikuti.
- [ ] Migrasi dan seeder berjalan bersih dari database kosong tanpa error.
- [ ] Data dummy lengkap (kategori, jenis, Mitra, layanan, ulasan, Customer) dengan gambar yang valid.
- [ ] Layanan yang belum diverifikasi admin tidak muncul di katalog.
- [ ] Popup izin lokasi muncul di beranda dan semua kondisi izin tertangani.
- [ ] Grid beranda, bottom bar (mobile), dan top bar (desktop) sudah sesuai project dan responsif.
- [ ] Pencarian AJAX di halaman baru berfungsi (debounce, loading, kosong, URL sinkron).
- [ ] Halaman daftar katalog menampilkan gambar, biaya dinamis (menit/jam/hari), rating, dan jarak; filter serta pengurutan bekerja lewat API.
- [ ] Halaman detail memakai **slug**, lengkap, dan kalkulator biaya dinamis akurat.
- [ ] Tidak ada error di console browser, log Laravel, maupun respons API.
- [ ] **`REPORT.md` sudah dibuat** dan memuat seluruh poin di bagian 7: ringkasan, daftar file baru/diubah beserta penjelasannya, penjelasan fitur, keputusan desain, kontrak API, data dummy, cara menjalankan dan menguji, kepatuhan terhadap instruksi, serta keterbatasan dan saran lanjutan.
- [ ] Isi `REPORT.md` akurat dan sesuai kondisi kode sebenarnya.
- [ ] Ringkasan singkat di akhir respons AI mengarahkan pembaca ke `REPORT.md` untuk detail lengkap.