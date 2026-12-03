# INSTRUCTURE.md — Fitur Register Mitra (Partner) QIW

Dokumen ini adalah instruksi untuk AI Agent agar membangun **fitur pendaftaran (register) Mitra** pada platform jasa harian on-demand **QIW**. Pendaftaran berbentuk **form bertahap (wizard)**: memilih tingkat dan jenis pekerjaan, mengisi identitas berbasis NIK KTP, alamat KTP dan domisili, data fisik, lalu mengunggah berkas validasi. Setelah dikirim, akun Mitra **tidak langsung aktif** melainkan berstatus **pending** sampai diverifikasi.

---

## 0. Aturan Wajib Sebelum Mulai Coding

1. **Baca dulu seluruh file instruksi dan lampiran yang disertakan** di perintah ini, di antaranya `STYLE.md`, `STRUCTURE.md`, folder `.agents/`, serta file instruksi lain yang ada. Semuanya adalah acuan utama.
2. **Pelajari project yang sudah ada secara langsung**, terutama tahap sebelumnya (halaman utama, pencarian, katalog, dan chat): data kategori dan jenis layanan yang sudah di-seed, pola autentikasi, komponen global, pola routing, pola pemanggilan API, dan konvensi penamaan. Pahami konteks project QIW dari situ. Ikuti konvensi yang ada dan jangan membuat struktur sendiri yang bertentangan.
3. **Seluruh tampilan wajib mengikuti `STYLE.md`** (pewarnaan, tipografi, spacing, gaya komponen).
4. Ikuti skill AI dan aturan di `.agents/` sebagai standar pengembangan.
5. **Fitur harus berjalan lancar tanpa error sedikit pun**: tidak ada error di console browser, log Laravel, respons API, migrasi, maupun seeder.
6. **Jangan merusak fitur yang sudah ada** (katalog, pencarian, chat, login Customer). Data Mitra dummy dari tahap sebelumnya harus tetap muncul dan berfungsi (lihat bagian 9).
7. **Setelah seluruh pengembangan dan pengujian selesai, wajib membuat `REPORT.md`** (aturan lengkap di bagian 11). Pekerjaan belum dianggap selesai sebelum laporan dibuat.

---

## 1. Konteks Proyek (Ringkas)

- **Aktor:** Customer (pemesan), Mitra (penyedia jasa), Admin (verifikasi dan pengelola).
- **Teknologi:**
  - Backend: PHP, Laravel 13, REST API, Sanctum
  - Database: MySQL
  - Frontend: React.js, React Router, TailwindCSS, Vite
- **Arsitektur:** frontend React dan backend Laravel terpisah, berkomunikasi lewat REST API. Backend hanya menyediakan endpoint JSON.
- **Tujuan verifikasi:** platform memiliki risiko penyalahgunaan layanan dan joki akun, sehingga identitas dan keahlian Mitra harus diverifikasi sesuai tingkat risiko pekerjaannya.

---

## 2. Cakupan dan Batasan Tahap Ini

**Termasuk:**
- Alur register Mitra bertahap (wizard) sampai pengiriman pendaftaran.
- Pengisian otomatis sebagian data dari NIK, serta dropdown wilayah bertingkat.
- Form alamat KTP, alamat domisili, data fisik dinamis per jenis pekerjaan, dan unggah berkas.
- Status pendaftaran **pending**, halaman status, dan penyimpanan berkas yang aman.
- Penyesuaian data dummy.

**Tidak termasuk (jangan dibangun sekarang):** halaman atau panel admin untuk meninjau dan menyetujui pendaftaran, pemasangan katalog oleh Mitra, pemesanan, dan pembayaran. Namun **struktur data harus siap** untuk tahap peninjauan admin berikutnya (lihat bagian 8).

---

## 3. Tingkat dan Jenis Pekerjaan

Gunakan **data kategori dan jenis layanan yang sudah ada** dari tahap sebelumnya. Jangan membuat duplikat. Bila perlu, tambahkan atribut persyaratan ke data yang ada. Persyaratan harus **dikelola sebagai data (konfigurasi di database/seeder)**, bukan ditulis berulang di banyak tempat, supaya backend dan frontend selalu konsisten.

| Tingkat | Jenis Pekerjaan | Syarat Berkas Pendukung | Peninjauan Admin |
|---|---|---|---|
| **Umum** | Kuli Bangunan, Kuli Serabutan, Kuli Angkut | Min. **3 foto bukti** + min. **1 video** (durasi min. 15 detik) | **Wajib**: admin memeriksa KTP, selfie, serta foto dan video bukti |
| **Menengah** | Perawatan & Pelayanan, Supir Kendaraan, Servis Elektronik & Mesin | Min. **4 foto bukti** + **1 bukti sertifikasi** + min. **1 video** (min. 15 detik) | **Wajib**: admin memeriksa KTP, selfie, **sertifikasi**, serta foto dan video bukti |
| **Tinggi (Berisiko Tinggi)** | Kesehatan & Pelayanan, Teknologi & Pemrograman, Manajemen & Akuntansi | Min. **5 foto bukti** + **2 bukti sertifikasi** (portofolio, sertifikat, tanda pengakuan) + min. **2 video** (masing-masing min. 15 detik) | **Wajib**: admin memeriksa sertifikasi **dan** seluruh bukti |

> **Kebijakan verifikasi seragam:** **seluruh pendaftar Mitra, di semua tingkat termasuk Umum, wajib diverifikasi admin** sebelum aktif. Tidak ada persetujuan otomatis pada tingkat mana pun. Ini keputusan sengaja demi keadilan dan konsistensi. Perbedaan antartingkat hanya pada **kelengkapan berkas yang diperiksa**, bukan pada perlu atau tidaknya verifikasi. Perhatikan bahwa aturan lama pada tahap sebelumnya yang menyebut tingkat Umum otomatis tervalidasi **tidak berlaku lagi**. Bila ada kode, data, atau seeder dari tahap sebelumnya yang masih mengasumsikan hal itu, selaraskan dengan kebijakan ini dan catat di laporan.

Syarat tambahan untuk **semua tingkat**:
- **KTP wajib** (foto KTP).
- **Foto wajah (selfie)** wajib, sesuai prinsip verifikasi identitas Mitra di dokumen proyek. Foto ini juga menjadi **foto profil** Mitra (dipakai di chat dan katalog).

Contoh bukti sertifikasi: SIM, sertifikat mengemudi, sertifikat keahlian, surat pengakuan bermaterai, portofolio, dan sejenisnya.

---

## 4. Alur Pendaftaran (Wizard)

Buat alur bertahap dengan **stepper/indikator progres**, validasi per langkah, tombol **Kembali/Lanjut**, dan **data tidak hilang saat pengguna kembali ke langkah sebelumnya**. Tampilan **mobile-first**, modern, dan sesuai `STYLE.md`. Halaman register adalah halaman publik (sebelum login), jadi gunakan tata letak yang sesuai untuk halaman non-login, bukan navigasi bawah milik pengguna yang sudah login.

Urutan langkah:

### Langkah 1 — Pilih Tingkat dan Jenis Pekerjaan
- Mitra memilih **satu tingkat** (Umum, Menengah, Tinggi), lalu memilih **satu jenis pekerjaan** di dalam tingkat itu.
- Tampilkan ringkasan **persyaratan berkas** dari tingkat yang dipilih dan keterangan apakah memerlukan peninjauan admin, agar Mitra tahu sejak awal apa yang harus disiapkan.
- Pilihan ini menentukan data fisik (langkah 4) dan syarat berkas (langkah 5).

### Langkah 2 — Buat Akun
- Mitra membuat akun (misalnya email atau nomor HP, dan password) mengikuti pola autentikasi yang sudah ada di project.
- Setelah akun dibuat, backend membuat **pendaftaran berstatus draft** yang terhubung ke akun, dan frontend menerima token Sanctum. Dengan ini langkah-langkah berikutnya **tersimpan ke server** dan unggah berkas bisa dilakukan per file lewat AJAX.
- Jika Mitra menutup halaman lalu login kembali sebelum selesai, ia dapat **melanjutkan dari langkah terakhir** yang tersimpan.
- Periksa dan ikuti pola login/register yang ada. Bila ada kebutuhan menyesuaikan urutan langkah ini, catat alasannya di laporan.

### Langkah 3 — Identitas (NIK KTP) dan Alamat KTP
Lihat rincian di bagian 5 dan 6. Ringkasnya:
- Mitra memasukkan **NIK 16 digit (wajib)**.
- Sebagian kolom terisi otomatis dari hasil pengecekan NIK.
- Mitra melengkapi sisa data identitas dan memilih wilayah alamat KTP lewat dropdown bertingkat, lalu mengisi **alamat detail**.

### Langkah 4 — Alamat Domisili
- Sediakan **checkbox "Sama dengan alamat KTP"**.
- Bila dicentang: isi domisili otomatis sama dengan alamat KTP dan kolomnya terkunci. Jika alamat KTP diubah, domisili ikut menyesuaikan selama checkbox masih dicentang.
- Bila tidak dicentang: Mitra **mengisi sendiri** domisili lengkap (provinsi, kabupaten/kota, kecamatan, kelurahan/desa dengan dropdown bertingkat yang sama, serta alamat detail).

### Langkah 5 — Data Fisik
- Pertanyaan **mengikuti jenis pekerjaan yang dipilih** (lihat bagian 7).

### Langkah 6 — Validasi Berkas
- Mitra mengunggah KTP, foto wajah, foto bukti, sertifikasi, dan video sesuai tingkat (lihat bagian 8).
- Tampilkan **daftar persyaratan dengan penghitung langsung** (misalnya "Foto bukti 2/4", "Video 0/1") dan penanda terpenuhi atau belum.

### Langkah 7 — Tinjau dan Kirim
- Tampilkan **ringkasan seluruh isian** untuk dicek ulang (NIK ditampilkan sebagian saja, lihat bagian 10).
- Sediakan **persetujuan penggunaan data pribadi** dan pernyataan bahwa data yang diisi benar. Tombol kirim aktif hanya bila seluruh persyaratan terpenuhi.
- Cegah pengiriman ganda.
- Setelah dikirim, status berubah menjadi **pending** dan Mitra diarahkan ke halaman status (bagian 9).

---

## 5. Integrasi Pengecekan NIK

Gunakan layanan pengecekan NIK berikut:

```
GET https://api.glianalabs.com/v1/tools/verify-nik?nik=<NIK 16 digit>
```

Contoh uji: `nik=3171014102900002`. Layanan ini gratis, tanpa API key, dan memiliki batas laju per IP.

Contoh bentuk respons:

```json
{
  "ok": true,
  "format": true,
  "region": {
    "kode": "31.71",
    "kabupaten_kota": "Kota Administrasi Jakarta Pusat",
    "provinsi": "Daerah Khusus Ibukota Jakarta"
  },
  "birth_date": "1990-02-01",
  "gender": "P",
  "agrees": {},
  "notes": [],
  "note": "Structural check only: ..."
}
```

### 5.1 Hal Penting yang Harus Dipahami
- Layanan ini **hanya memeriksa struktur NIK**: format 16 digit, kode wilayah, serta tanggal lahir dan jenis kelamin yang terkandung dalam angka NIK. **Bukan verifikasi Dukcapil.** NIK karangan yang berformat benar tetap lolos.
- Layanan ini **tidak mengembalikan** nama, tempat lahir, kecamatan, kelurahan/desa, maupun alamat detail. Data tersebut **harus diisi manual** oleh Mitra.
- Karena itu, **jangan menampilkan atau menulis bahwa KTP/NIK "terverifikasi"**. Gunakan istilah seperti "Format NIK valid". Keaslian identitas tetap ditentukan peninjauan admin atas foto KTP.
- Jenis kelamin pada respons berupa kode (misalnya `P` untuk perempuan dan `L` untuk laki-laki). Petakan ke label yang sesuai di antarmuka.

### 5.2 Kolom yang Terisi Otomatis dari NIK
- **Tanggal lahir.**
- **Jenis kelamin.**
- **Provinsi** dan **Kabupaten/Kota** untuk alamat KTP, dipilihkan otomatis pada dropdown wilayah.

Kolom yang diisi Mitra sendiri: **nama lengkap (sesuai KTP)**, **tempat lahir**, **kecamatan**, **kelurahan/desa**, **alamat detail**, serta data lain yang dibutuhkan.

### 5.3 Cara Mencocokkan Wilayah
- **Jangan mencocokkan berdasarkan nama.** Nama provinsi dari layanan NIK bisa berbeda penulisannya dengan data wilayah (misalnya "Daerah Khusus Ibukota Jakarta" dibanding "DKI Jakarta").
- **Cocokkan berdasarkan kode.** Kode wilayah dari NIK (misalnya `31.71`) berformat sama dengan kode kabupaten/kota di data wilayah. Kode provinsi adalah bagian sebelum titik (`31`). Gunakan kode ini untuk memilihkan provinsi dan kabupaten/kota secara otomatis.
- Bila kode tidak ditemukan di data wilayah, biarkan dropdown kosong dan minta Mitra memilih manual tanpa error.

### 5.4 Perilaku Antarmuka
- Validasi lokal dulu: hanya angka dan tepat 16 digit.
- Pengecekan dijalankan lewat **AJAX** saat 16 digit lengkap (atau lewat tombol cek), dengan **indikator loading** dan **pencegahan request ganda atau usang**.
- Kolom yang terisi dari NIK (tanggal lahir, jenis kelamin) ditandai jelas sebagai terisi otomatis dan **dikunci**. Bila NIK diubah, isian otomatis diperbarui dan pilihan wilayah yang bergantung padanya ikut diatur ulang.
- Tangani semua kondisi dengan pesan jelas dan tanpa memblokir secara permanen: NIK tidak valid, wilayah tidak dikenali, layanan tidak bisa dihubungi atau timeout, dan batas laju terlampaui. Bila layanan gagal, **izinkan pengisian manual** disertai catatan bahwa pengecekan otomatis tidak tersedia. Peninjauan admin tetap menjadi penentu.
- **Satu NIK hanya boleh terdaftar pada satu akun Mitra.** Tolak NIK yang sudah terpakai dengan pesan yang tidak membocorkan data pemilik lain.

### 5.5 Pemanggilan dari Backend
- Panggil layanan NIK **melalui backend** (bukan langsung dari browser), dengan batas waktu (timeout), rate limiting milik sendiri, dan penanganan error yang rapi. Alasannya: NIK adalah data sensitif dan perlu dikontrol alurnya, serta menghindari kendala CORS.
- **Jangan mencatat NIK lengkap di log** dan jangan menyimpan hasil pengecekan di cache bersama.

---

## 6. Integrasi Data Wilayah (Dropdown Bertingkat)

Gunakan layanan data wilayah berikut untuk **alamat KTP maupun domisili**:

| Tingkat | Endpoint |
|---|---|
| Provinsi | `https://wilayah.id/api/provinces.json` |
| Kabupaten/Kota | `https://wilayah.id/api/regencies/[KODE_PROVINSI].json` |
| Kecamatan | `https://wilayah.id/api/districts/[KODE_KABUPATEN].json` |
| Kelurahan/Desa | `https://wilayah.id/api/villages/[KODE_KECAMATAN].json` |

Bentuk respons seragam: `data` berisi daftar `{ code, name }` dan `meta` berisi tingkat administratif serta tanggal pembaruan. Contoh kode: provinsi `31`, kabupaten/kota `31.74`, kecamatan `31.74.09`, kelurahan/desa `31.74.09.1002`.

Ketentuan:
- Dropdown **bertingkat (cascading)**: memilih tingkat atas memuat tingkat di bawahnya secara AJAX dan mengosongkan pilihan di bawahnya. Dropdown di bawahnya **nonaktif sampai tingkat atasnya dipilih**.
- Sediakan **indikator loading**, penanganan error, dan percobaan ulang. Dropdown disarankan **dapat dicari (searchable)** karena daftar bisa panjang.
- Disarankan **mengambil data wilayah melalui backend dengan cache**, agar cepat, hemat panggilan ke layanan luar, dan tahan terhadap gangguan atau kendala CORS. Pilih pendekatan yang konsisten dengan arsitektur project dan jelaskan alasannya di laporan.
- Simpan **kode dan nama** setiap tingkat wilayah (bukan nama saja), agar data tetap konsisten bila penulisan nama berubah.
- Tersedia **kolom alamat detail** (jalan, nomor, RT/RW, dan keterangan lain) pada alamat KTP dan alamat domisili. Kode pos bersifat opsional.
- Komponen pemilih wilayah **dibuat global dan reusable**, dipakai oleh alamat KTP dan domisili.

---

## 7. Data Fisik Dinamis per Jenis Pekerjaan

Pertanyaan data fisik **bergantung pada jenis pekerjaan yang dipilih** pada langkah 1.

- Kelola pertanyaan sebagai **data terstruktur (bukan ditulis permanen di halaman)**, sehingga mudah diubah dan ditambah. Dukung tipe isian yang umum, seperti angka dengan satuan, pilihan tunggal, pilihan ganda, ya/tidak, dan teks singkat, lengkap dengan status wajib atau opsional dan validasi.
- Simpan jawaban terhubung ke pendaftaran Mitra dan jenis pekerjaannya.
- Tampilkan **pertanyaan umum** (misalnya tinggi badan, berat badan, golongan darah, dan kondisi kesehatan yang relevan) ditambah **pertanyaan khusus jenis pekerjaan**. Jangan menanyakan hal yang tidak relevan dengan pekerjaan tersebut.

Contoh arah pertanyaan (AI boleh menyempurnakan agar sesuai dan masuk akal):

| Jenis Pekerjaan | Contoh Pertanyaan |
|---|---|
| Kuli Bangunan | Pengalaman (tahun), kemampuan angkat beban, riwayat cedera atau penyakit yang memengaruhi pekerjaan, keahlian spesifik (batu, kayu, cat, dan sebagainya), memiliki alat sendiri |
| Kuli Serabutan | Jenis pekerjaan yang sanggup dilakukan, pengalaman, kondisi fisik, alergi atau pantangan |
| Kuli Angkut | Kemampuan angkat beban, pengalaman, riwayat cedera punggung atau sendi, memiliki alat bantu (troli, gerobak) |
| Perawatan & Pelayanan | Keahlian spesifik, alergi atau kondisi kulit yang relevan, pengalaman, membawa peralatan sendiri |
| Supir Kendaraan | Jenis dan golongan SIM, masa berlaku SIM, jenis kendaraan yang dikuasai, kebutuhan kacamata, golongan darah, memiliki kendaraan sendiri |
| Servis Elektronik & Mesin | Bidang servis, pengalaman, peralatan yang dimiliki, kesediaan datang ke lokasi |
| Kesehatan & Pelayanan | Bidang layanan, pengalaman, kondisi kesehatan umum, riwayat penyakit menular yang relevan, riwayat vaksinasi, kesediaan dan jadwal kerja |
| Teknologi & Pemrograman | Bidang keahlian, pengalaman, peralatan, kesediaan datang ke lokasi atau jarak jauh |
| Manajemen & Akuntansi | Bidang keahlian, pengalaman, jenis dokumen atau perangkat lunak yang dikuasai, ketersediaan waktu paruh waktu |

Catatan: data fisik dan kesehatan bersifat sensitif. Terapkan perlindungan seperti di bagian 10 dan jangan menampilkannya ke Customer.

---

## 8. Validasi Berkas dan Peninjauan

### 8.1 Aturan Unggah
- Unggah **per file lewat AJAX** dengan **pratinjau**, **indikator progres**, **hapus/ganti file**, dan **coba ulang** bila gagal.
- Persyaratan jumlah dan jenis berkas **mengikuti tingkat** (tabel bagian 3) dan harus divalidasi di **frontend dan backend**. Backend adalah penentu akhir. Pengiriman ditolak bila persyaratan belum terpenuhi.
- Validasi **tipe file sebenarnya (isi file, bukan hanya ekstensi)**:
  - Foto: JPG, PNG, atau WebP.
  - Sertifikasi: PDF atau gambar.
  - Video: format umum seperti MP4, WebM, atau MOV.
- **Durasi video minimal 15 detik** per video. Cek di frontend (metadata video) dan di backend bila lingkungan server memungkinkan. Bila durasi tidak bisa diverifikasi di server, catat sebagai keterbatasan di laporan.
- Tetapkan **batas ukuran dan jumlah maksimum yang wajar** untuk foto, sertifikasi, dan video (misalnya foto dan sertifikasi beberapa MB per file, video puluhan MB), selaraskan dengan batas unggah server, tampilkan pesan yang jelas bila dilanggar, dan **jelaskan angka yang dipilih di laporan**.
- Foto wajah (selfie) wajib sebagai bukti identitas dan sebagai foto profil. Foto KTP wajib.

### 8.2 Penyimpanan Aman
- Seluruh berkas, terutama **KTP, selfie, dan sertifikasi**, disimpan di **penyimpanan privat Laravel**, **bukan di penyimpanan publik**, tanpa tautan simbolik publik.
- Gunakan **nama file acak** yang tidak bisa ditebak. Simpan di database hanya **jalur relatif**, bukan URL publik, beserta jenis berkas, tipe, ukuran, dan (untuk video) durasi.
- Berkas disajikan lewat **endpoint terautentikasi dengan otorisasi**: hanya pemilik berkas dan admin yang berwenang. Pilih pendekatan yang aman dan konsisten dengan yang dipakai pada fitur chat (misalnya akses terautentikasi atau URL bertanda tangan sementara).
- Foto profil yang dipakai di tempat lain (chat, katalog) hanya boleh dibuka setelah Mitra disetujui dan lewat mekanisme yang aman. Jelaskan pendekatannya di laporan.

### 8.3 Dukungan untuk Peninjauan Admin (Tahap Berikutnya)
Panel admin belum dibangun sekarang, tetapi data harus siap:
- **Semua pendaftaran, di semua tingkat, masuk antrean peninjauan admin.** Tidak ada jalur persetujuan otomatis.
- Cakupan peninjauan per tingkat: Umum memeriksa KTP, selfie, foto, dan video bukti. Menengah menambah sertifikasi. Tinggi memeriksa sertifikasi dan seluruh bukti.
- Kolom penunjang peninjauan: waktu pengiriman, peninjau, waktu tinjau, dan alasan penolakan.

---

## 9. Status Pendaftaran

- Saat dikirim, status pendaftaran adalah **pending**. **Mitra tidak langsung aktif** dan **belum dapat memasang katalog**.
- Siapkan status yang memadai untuk tahap berikutnya: **draft** (belum dikirim), **pending**, **disetujui**, dan **ditolak** (dengan alasan).
- **Hanya Mitra berstatus disetujui yang boleh tampil di katalog Customer** dan dapat menerima chat atau pesanan.
- **Berlaku sama untuk semua tingkat, termasuk Umum:** status pendaftaran selalu **pending** setelah dikirim dan hanya berubah menjadi disetujui atau ditolak melalui peninjauan admin. **Jangan membuat mekanisme persetujuan otomatis.** Pesan menunggu verifikasi tampil sama untuk semua tingkat.
- **Tampilkan di frontend kalimat yang menjelaskan bahwa verifikasi memerlukan waktu beberapa hari kerja**, misalnya:
  > "Pendaftaran Anda berhasil dikirim dan sedang menunggu verifikasi. Proses ini memerlukan beberapa hari kerja. Anda baru dapat memasang katalog layanan setelah akun disetujui."
  
  Kalimat boleh disesuaikan agar sesuai gaya bahasa di `STYLE.md`, tetapi maknanya harus sama.
- Buat **halaman status** untuk Mitra yang login saat berstatus draft atau pending: menampilkan status terkini, ringkasan pendaftaran, tanggal pengiriman, dan pesan di atas. Mitra draft diarahkan untuk melanjutkan pendaftaran. Mitra berstatus ditolak melihat alasan (bila ada) dengan arahan yang sopan. Bila halaman Mitra yang lain belum ada, cukup halaman status ini yang menjadi tujuan setelah login.
- **Dummy Mitra dari tahap sebelumnya harus diberi status disetujui** agar katalog dan chat tetap berjalan seperti semula.

---

## 10. Keamanan dan Privasi Data

Data NIK, foto KTP, selfie, dan data kesehatan adalah **data pribadi sensitif**. Terapkan:

- **Enkripsi NIK di database** (enkripsi bawaan Laravel). Untuk memeriksa keunikan NIK tanpa menyimpannya terbuka, gunakan **hash terpisah** yang dapat dicari. Jelaskan pendekatannya di laporan.
- **Tampilkan NIK sebagian saja** (misalnya empat digit terakhir) setelah dimasukkan, pada ringkasan dan halaman status. Jangan mengirim NIK utuh ke bagian yang tidak membutuhkannya.
- NIK dan data pribadi **tidak boleh muncul di log, pesan error, atau respons API publik**, dan **tidak boleh terlihat oleh Customer**.
- Semua endpoint pendaftaran dilindungi autentikasi Sanctum (kecuali pembuatan akun, pengecekan wilayah, dan pengecekan NIK yang bersifat publik) dan memakai **policy** agar Mitra hanya mengakses pendaftarannya sendiri.
- Terapkan **validasi ketat**, **rate limiting** (terutama pembuatan akun, pengecekan NIK, dan unggah berkas), serta perlindungan terhadap pengiriman ganda.
- Sediakan **persetujuan penggunaan data pribadi** pada langkah akhir, dengan penjelasan singkat tujuan penggunaan data.
- Data dummy dan laporan **tidak boleh memuat data pribadi asli**. Gunakan NIK dan identitas rekaan.

---

## 11. Laporan Akhir — Wajib Membuat `REPORT.md`

Setelah seluruh pengembangan **dan pengujian** selesai, AI Agent **wajib membuat `REPORT.md`**. Bila `REPORT.md` sudah ada dari tahap sebelumnya, **tambahkan bagian baru untuk tahap register ini tanpa menghapus isi lama**. Laporan harus jujur, akurat, dan mencerminkan kondisi kode sebenarnya, dalam Bahasa Indonesia yang jelas.

### 11.1 Isi Minimal
1. **Ringkasan pekerjaan** dan status akhir (selesai, sebagian, atau belum).
2. **Daftar perubahan lengkap**, dipisahkan antara yang **dibuat baru** dan yang **diubah**, untuk migrasi, model, policy, controller, request/validasi, resource, route API, seeder, komponen dan halaman frontend, konfigurasi, dan dependensi. Untuk setiap item tulis: nama file, status (baru/diubah), **penjelasan fungsi dan alasannya**, dan untuk file yang diubah, apa yang berubah.
3. **Penjelasan alur wizard** langkah demi langkah, termasuk cara kerja draft dan pelanjutan pendaftaran.
4. **Penjelasan integrasi NIK**: apa yang terisi otomatis, apa yang manual, cara pencocokan wilayah berdasarkan kode, penanganan error atau layanan tidak tersedia, serta penegasan bahwa ini pemeriksaan struktur, bukan verifikasi Dukcapil.
5. **Penjelasan integrasi wilayah**: pendekatan pengambilan data (langsung atau lewat backend dengan cache) beserta alasannya, dan cara kerja dropdown bertingkat serta opsi "sama dengan alamat KTP".
6. **Penjelasan data fisik dinamis**: struktur penyimpanan pertanyaan dan jawaban, serta daftar pertanyaan per jenis pekerjaan.
7. **Penjelasan validasi berkas**: aturan per tingkat, batas ukuran dan jumlah yang dipilih beserta alasannya, cara memvalidasi durasi video, penyimpanan privat, dan cara penyajian berkas yang aman.
8. **Rancangan status dan kesiapan peninjauan admin**, termasuk penegasan bahwa seluruh tingkat (termasuk Umum) wajib diverifikasi admin, serta penyesuaian pada kode atau seeder tahap sebelumnya yang dulu mengasumsikan Umum otomatis tervalidasi.
9. **Keputusan keamanan dan privasi**: enkripsi NIK, hash keunikan, penyamaran tampilan, dan akses berkas.
10. **Keputusan desain dan asumsi** yang diambil.
11. **Kontrak API**: daftar endpoint beserta contoh parameter dan respons.
12. **Data dummy dan akun uji** (kredensial dan identitas rekaan).
13. **Cara menjalankan dan menguji**, beserta **hasil pengujian** untuk setiap skenario di bagian 12.
14. **Kepatuhan terhadap instruksi**: daftar centang yang mencocokkan setiap poin `INSTRUCTURE.md` dengan hasil (selesai/sebagian/tidak) dan catatan.
15. **Keterbatasan, masalah yang diketahui, dan saran tahap berikutnya** (misalnya panel admin untuk verifikasi, verifikasi NIK resmi, dan pemasangan katalog oleh Mitra).

### 11.2 Aturan Penulisan
- Jangan menyatakan sesuatu "selesai" bila belum benar-benar dibuat dan diuji. Sebutkan terus terang bagian yang gagal atau menyimpang beserta alasannya.
- Gunakan Markdown yang rapi (judul bertingkat, tabel, blok kode).
- **Jangan menyertakan rahasia atau data pribadi asli** (token, isi `.env`, NIK asli).

---

## 12. Panduan Pengujian

Uji minimal skenario berikut:

**Alur dan tingkat**
- Mendaftar penuh sebagai Mitra pada **masing-masing tiga tingkat** dan satu jenis di tiap tingkat. Pastikan syarat berkas berbeda sesuai tingkat.
- Menutup halaman di tengah pendaftaran, login ulang, dan **melanjutkan dari langkah terakhir**.
- Kembali ke langkah sebelumnya tanpa kehilangan data.

**NIK**
- NIK valid (contoh `3171014102900002`): tanggal lahir, jenis kelamin, provinsi, dan kabupaten/kota terisi benar, dan dropdown dipilihkan berdasarkan kode.
- NIK kurang atau lebih dari 16 digit, mengandung huruf, kode wilayah tidak dikenal, dan NIK yang sudah terdaftar.
- Layanan NIK tidak dapat dihubungi atau terkena batas laju: tampil pesan jelas dan **pengisian manual tetap bisa dilakukan**.
- Mengubah NIK setelah terisi: isian otomatis dan pilihan wilayah ikut diperbarui.

**Wilayah dan alamat**
- Dropdown bertingkat memuat dan mengosongkan pilihan dengan benar, termasuk kondisi gagal muat dan coba ulang.
- Checkbox "Sama dengan alamat KTP": dicentang menyalin dan mengunci, diubah alamat KTP ikut berubah, dan dihapus centang membuka kolom untuk diisi sendiri.

**Data fisik dan berkas**
- Pertanyaan data fisik berubah sesuai jenis pekerjaan.
- Unggah berkas kurang dari syarat, file bukan gambar atau video yang menyamar, ukuran melebihi batas, dan video kurang dari 15 detik: semuanya ditolak dengan pesan jelas di frontend dan backend.
- Berkas tersimpan di **penyimpanan privat**, tidak bisa diakses lewat URL publik atau tanpa login, dan tidak bisa diakses oleh pengguna lain.

**Status dan dampak**
- Setelah kirim: status **pending**, kalimat menunggu verifikasi beberapa hari kerja tampil, dan pengiriman ganda dicegah.
- Mitra pending **tidak muncul di katalog** dan tidak bisa memasang katalog.
- **Mitra dummy lama tetap muncul di katalog dan chat tetap berjalan.**
- Customer tidak dapat melihat NIK atau data pribadi Mitra.

**Umum**
- Tampilan responsif di mobile dan desktop, serta state loading, kosong, dan error yang rapi.
- Tidak ada error di console browser, log Laravel, maupun respons API, dan NIK tidak muncul di log.

---

## 13. Checklist Penerimaan (Harus Lolos Semua)

- [ ] Semua file instruksi (`STYLE.md`, `STRUCTURE.md`, `.agents/`, dll.) dan tahap sebelumnya sudah dibaca dan diikuti.
- [ ] Wizard register berjalan berurutan: pilih tingkat dan jenis, buat akun, identitas dan alamat KTP, domisili, data fisik, validasi berkas, tinjau dan kirim.
- [ ] Tiga tingkat dan sembilan jenis pekerjaan memakai data yang sudah ada (tanpa duplikasi), dengan syarat berkas sesuai bagian 3.
- [ ] NIK wajib 16 digit, dicek lewat backend ke layanan NIK, dan **tanggal lahir, jenis kelamin, provinsi, serta kabupaten/kota terisi otomatis**. Nama, tempat lahir, kecamatan, kelurahan/desa, dan alamat detail diisi manual.
- [ ] Wilayah dicocokkan berdasarkan **kode** (bukan nama) dan tidak ada klaim "terverifikasi Dukcapil" di antarmuka.
- [ ] Kegagalan layanan NIK atau wilayah tidak memblokir pendaftaran secara permanen (ada pengisian manual dan coba ulang).
- [ ] Satu NIK hanya untuk satu akun Mitra.
- [ ] Dropdown provinsi, kabupaten/kota, kecamatan, dan kelurahan/desa bertingkat dan berfungsi untuk alamat KTP dan domisili, lengkap dengan kolom alamat detail.
- [ ] Checkbox "Sama dengan alamat KTP" berfungsi penuh.
- [ ] Data fisik dinamis mengikuti jenis pekerjaan dan dikelola sebagai data.
- [ ] Unggah berkas AJAX dengan pratinjau dan progres; syarat foto, sertifikasi, video (min. 15 detik), KTP, dan selfie divalidasi di frontend dan backend sesuai tingkat.
- [ ] Berkas tersimpan di **penyimpanan privat**, bernama acak, dan hanya dapat diakses pemilik dan admin lewat endpoint terautentikasi.
- [ ] Setelah dikirim, status **pending**, kalimat verifikasi beberapa hari kerja tampil di frontend, dan Mitra belum bisa memasang katalog.
- [ ] Hanya Mitra berstatus disetujui yang tampil di katalog; **dummy Mitra lama sudah disetujui** dan fitur lama tidak rusak.
- [ ] NIK terenkripsi, ditampilkan sebagian, tidak ada di log, dan tidak terlihat oleh Customer.
- [ ] **Semua tingkat, termasuk Umum, wajib diverifikasi admin**: tidak ada persetujuan otomatis, dan sisa asumsi lama (Umum otomatis tervalidasi) sudah diselaraskan.
- [ ] Struktur data siap untuk peninjauan admin tahap berikutnya.
- [ ] Tampilan sesuai `STYLE.md`, responsif, dan memiliki state loading, kosong, serta error yang rapi.
- [ ] Tidak ada error di console browser, log Laravel, maupun respons API.
- [ ] **`REPORT.md` sudah dibuat/diperbarui**, akurat, dan memuat seluruh poin di bagian 11.