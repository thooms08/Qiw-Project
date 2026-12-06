# INSTRUCTURE.md — Fitur Profil Pengguna (Mitra dan Customer) QIW

Dokumen ini adalah instruksi untuk AI Agent agar membangun **fitur profil pengguna** pada platform jasa harian on-demand **QIW**, untuk dua peran:

- **Mitra (partner):** dapat mengubah nama tampilan, foto profil, email, nomor WhatsApp, alamat, dan data pendukung lain, serta **menambah bukti atau sertifikasi** di bidang pekerjaannya.
- **Customer:** dapat mengedit informasi dirinya.
- **Kedua peran:** dapat mengubah **username** dan **password**.

---

## 0. Aturan Wajib Sebelum Mulai Coding

1. **Baca dulu seluruh file instruksi dan lampiran yang disertakan** di perintah ini, di antaranya `STYLE.md`, `STRUCTURE.md`, folder `.agents/`, serta file instruksi lain yang ada. Semuanya adalah acuan utama.
2. **Pelajari project yang sudah ada secara langsung**, terutama tahap sebelumnya (halaman utama, pencarian, katalog, chat, dan register Mitra): struktur data pengguna dan profil, pola autentikasi (Sanctum), komponen global (termasuk pemilih wilayah bertingkat), pola routing, pola pemanggilan API, penyimpanan berkas privat, dan konvensi penamaan. Ikuti konvensi yang ada dan jangan membuat struktur sendiri yang bertentangan.
3. **Seluruh tampilan wajib mengikuti `STYLE.md`** (pewarnaan, tipografi, spacing, gaya komponen).
4. Ikuti skill AI dan aturan di `.agents/` sebagai standar pengembangan.
5. **Fitur harus berjalan lancar tanpa error sedikit pun**: tidak ada error di console browser, log Laravel, respons API, migrasi, maupun seeder.
6. **Jangan merusak fitur yang sudah ada** (login, katalog, pencarian, chat, register Mitra). Perubahan profil harus tercermin dengan benar di seluruh aplikasi (lihat bagian 8).
7. **Setelah seluruh pengembangan dan pengujian selesai, wajib membuat `REPORT.md`** (aturan lengkap di bagian 12). Pekerjaan belum dianggap selesai sebelum laporan dibuat.

---

## 1. Konteks Proyek (Ringkas)

- **Aktor:** Customer (pemesan), Mitra (penyedia jasa), Admin (verifikasi dan pengelola).
- **Teknologi:**
  - Backend: PHP, Laravel 13, REST API, Sanctum
  - Database: MySQL
  - Frontend: React.js, React Router, TailwindCSS, Vite
- **Arsitektur:** frontend React dan backend Laravel terpisah, berkomunikasi lewat REST API. Backend hanya menyediakan endpoint JSON.
- **Prinsip platform yang harus dijaga:** koordinasi dilakukan lewat chat dalam aplikasi **tanpa membagikan nomor pribadi**, dan identitas Mitra diverifikasi admin untuk mencegah joki akun. Fitur profil tidak boleh melemahkan dua prinsip ini.

---

## 2. Cakupan dan Batasan Tahap Ini

**Termasuk:**
- Halaman profil untuk Customer dan Mitra, dengan bagian-bagian yang bisa diedit terpisah.
- Ubah nama tampilan, foto profil, email, nomor WhatsApp, alamat, username, dan password.
- Khusus Mitra: kelola bukti dan sertifikasi tambahan serta data pendukung (data fisik).
- Riwayat perubahan data sensitif, keamanan akun, dan penyesuaian data dummy.

**Tidak termasuk (jangan dibangun sekarang):**
- Panel admin untuk meninjau bukti atau sertifikasi baru (struktur data harus siap, lihat bagian 6).
- Mengubah **tingkat atau jenis pekerjaan** Mitra, serta mengubah **NIK, foto KTP, dan nama sesuai KTP** (data identitas terverifikasi, lihat bagian 4.3).
- Verifikasi kepemilikan nomor WhatsApp lewat OTP, hapus akun, pemasangan katalog, pemesanan, dan pembayaran.

---

## 3. Struktur Halaman Profil

Buat halaman profil untuk **area Customer** dan **area Mitra** sesuai pola yang sudah ada. Komponen yang sama (kartu bagian, form, unggah foto, ubah username, ubah password, pemilih wilayah) **dibuat global dan reusable** agar dipakai kedua peran tanpa duplikasi kode.

Halaman profil terbagi dalam bagian-bagian yang **disimpan terpisah** (tombol simpan dan pesan hasil per bagian), bukan satu form raksasa:

| Bagian | Customer | Mitra |
|---|---|---|
| Ringkasan profil (foto, nama, username, status) | Ya | Ya, ditambah status verifikasi dan tingkat/jenis pekerjaan |
| Informasi pribadi | Ya | Ya |
| Kontak (email, nomor WhatsApp) | Ya | Ya |
| Alamat | Ya | Ya (alamat domisili) |
| Akun dan keamanan (username, password) | Ya | Ya |
| Bukti dan sertifikasi | Tidak ada | Ya |
| Data fisik/pendukung | Tidak ada | Ya |
| Data identitas terkunci (NIK sebagian, nama sesuai KTP, alamat KTP) | Tidak ada | Ya, hanya tampil (read-only) |

Ketentuan antarmuka:
- **Mobile-first**, modern, dan nyaman di desktop. Tersedia navigasi antarbagian (misalnya tab atau daftar menu) dan menu **Profil** pada navigasi Customer maupun Mitra, mengikuti pola navigasi yang sudah ada.
- Sediakan **state loading (skeleton), error, dan sukses** yang rapi, **pesan kesalahan per kolom** yang berasal dari validasi API, serta **peringatan perubahan belum disimpan** bila pengguna berpindah halaman.
- Cegah pengiriman ganda saat menyimpan, dan tampilkan konfirmasi sukses yang jelas.

---

## 4. Instruksi Profil Mitra

### 4.1 Yang Dapat Diubah Mitra
- **Nama tampilan** (nama yang terlihat oleh Customer di katalog dan chat).
- **Foto profil.**
- **Alamat email.**
- **Nomor WhatsApp.**
- **Alamat domisili** (dropdown wilayah bertingkat dan alamat detail).
- **Data fisik/pendukung** (pertanyaan dinamis sesuai jenis pekerjaan, memakai struktur yang sama dengan saat register).
- **Username dan password** (bagian 7).
- **Menambah bukti atau sertifikasi** di bidang pekerjaannya (bagian 6).

### 4.2 Nama Tampilan dan Nama Sesuai KTP
- Mitra bebas mengganti **nama tampilan**.
- **Nama sesuai KTP** sudah dicocokkan admin dengan foto KTP, sehingga **dikunci dan hanya tampil** (read-only) di profil Mitra. Bila data saat ini hanya punya satu kolom nama, pisahkan menjadi nama sesuai KTP (terkunci, dipakai untuk verifikasi) dan nama tampilan (dapat diedit), lalu isi nama tampilan awal dari nama yang ada. Jelaskan penyesuaian ini di laporan.
- Nama tampilan wajib wajar (panjang dibatasi, tanpa karakter aneh, tanpa kata yang menyesatkan seperti "Admin" atau "Resmi QIW").

### 4.3 Data Identitas Terkunci
- **NIK, foto KTP, nama sesuai KTP, alamat KTP, tanggal lahir, dan jenis kelamin** adalah data identitas terverifikasi. **Tidak dapat diubah dari profil**, dan backend harus **menolak** upaya mengubahnya lewat request manual.
- Tampilkan sebagai informasi terkunci dengan keterangan singkat bahwa data identitas hanya bisa diubah lewat proses verifikasi ulang (proses ini belum dibangun, cukup keterangan). NIK ditampilkan **sebagian saja** (misalnya empat digit terakhir).
- **Foto verifikasi (selfie) dan foto KTP dari proses register tetap tersimpan terpisah dan tidak ditimpa** ketika Mitra mengganti foto profil. Hal ini penting agar admin tetap punya pembanding identitas.

### 4.4 Foto Profil Mitra
- Mitra **tidak boleh menghapus foto profil sama sekali** (hanya mengganti), karena foto wajah yang jelas adalah bagian dari kepercayaan Customer dan pencegahan joki akun. Tampilkan petunjuk agar memakai foto wajah yang jelas.
- Aturan teknis unggah foto profil: lihat bagian 5.

### 4.5 Alamat Domisili
- Gunakan **komponen pemilih wilayah bertingkat** dan sumber data wilayah yang sama dengan saat register (provinsi, kabupaten/kota, kecamatan, kelurahan/desa, serta alamat detail). Simpan **kode dan nama** setiap tingkat.
- **Alamat KTP tidak ikut berubah** ketika domisili diubah.
- Periksa apakah project menyimpan **titik lokasi (koordinat) Mitra** yang dipakai untuk pencarian terdekat di katalog. Bila ada, pastikan perubahan alamat **tidak merusak** fitur tersebut: perbarui atau tandai titik lokasi sesuai pola yang sudah ada, dan jelaskan keputusannya di laporan.

### 4.6 Kontak dan Privasi
- **Email dan nomor WhatsApp Mitra adalah data privat.** Jangan pernah ditampilkan ke Customer atau pengguna lain, dan jangan disertakan dalam respons API yang dapat dilihat pihak lain. Prinsip platform adalah koordinasi lewat chat dalam aplikasi.
- Yang boleh tampil ke Customer hanyalah data publik Mitra: nama tampilan, foto profil, jenis layanan, status verifikasi, rating, serta wilayah umum (misalnya kecamatan atau kota, bukan alamat detail).

### 4.7 Status Akun dan Hak Edit
- Mitra berstatus **pending atau draft** tetap dapat mengakses profil untuk mengubah data dasar (nama tampilan, foto, kontak, alamat, username, password). Bagian **bukti dan sertifikasi** untuk Mitra yang belum disetujui ditampilkan **hanya-baca** dengan keterangan bahwa pendaftaran sedang ditinjau.
- Pengelolaan bukti tambahan (bagian 6) **hanya aktif untuk Mitra berstatus disetujui**.

---

## 5. Aturan Foto Profil (Mitra dan Customer)

- Pengguna dapat mengunggah foto profil dengan **AJAX**: tampilkan **pratinjau**, kemampuan **memotong/menyesuaikan ke bentuk persegi atau lingkaran**, **indikator progres**, **batalkan**, dan **coba ulang**.
- **Ukuran maksimal 2 MB.** Validasi di **frontend dan backend**. Backend memvalidasi **tipe file sebenarnya (isi file, bukan hanya ekstensi)**; hanya JPG, PNG, atau WebP.
- Setelah lolos validasi, backend **mengubah gambar menjadi `.webp`**, menyesuaikan dimensi ke ukuran yang wajar, **menghapus metadata (termasuk lokasi GPS)**, dan memberi **nama file acak** yang tidak bisa ditebak.
- Simpan di **penyimpanan privat Laravel** (bukan penyimpanan publik, tanpa tautan simbolik publik), dengan hanya jalur relatif yang disimpan di database. Foto profil ditampilkan ke pengguna lain di katalog dan chat lewat **mekanisme penyajian yang aman dan konsisten** dengan yang sudah dipakai pada fitur chat dan register. Jelaskan pendekatan yang dipilih di laporan.
- **Saat foto diganti, hapus file foto lama** dari penyimpanan agar tidak menumpuk.
- **Customer** boleh menghapus foto profil sehingga kembali ke **avatar cadangan (inisial nama)**. **Mitra tidak boleh** (lihat 4.4).
- Rate limiting pada unggah foto profil.

---

## 6. Bukti dan Sertifikasi Tambahan (Khusus Mitra)

Mitra berstatus **disetujui** dapat **menambah bukti atau sertifikasi di bidang pekerjaannya** agar profilnya lebih meyakinkan. Contoh: sertifikat baru, portofolio, foto hasil kerja tambahan, atau video hasil kerja.

### 6.1 Aturan
- Jenis yang dapat ditambah: **sertifikasi** (PDF atau gambar), **foto bukti** (JPG, PNG, WebP), dan **video bukti** (MP4, WebM, MOV) dengan **durasi minimal 15 detik**. Berikan judul atau keterangan singkat untuk setiap bukti.
- Gunakan **aturan unggah yang sama** dengan saat register: unggah per file lewat **AJAX** dengan pratinjau dan progres, validasi tipe file sebenarnya, **batas ukuran dan jumlah yang sama** dengan yang sudah ditetapkan pada fitur register, validasi di frontend dan backend, serta validasi durasi video bila memungkinkan.
- Semua berkas disimpan di **penyimpanan privat**, bernama acak, hanya dengan jalur relatif di database, dan disajikan lewat **endpoint terautentikasi dengan otorisasi** (pemilik dan admin yang berwenang).
- Bukti yang ditambah harus **relevan dengan jenis pekerjaan Mitra** (bidang yang sudah terdaftar). Mitra tidak dapat menambah bukti untuk bidang lain lewat fitur ini.

### 6.2 Status Peninjauan Bukti Baru
- Sesuai kebijakan platform bahwa semua verifikasi dilakukan admin, **setiap bukti atau sertifikasi baru berstatus menunggu (pending)** sampai ditinjau admin. Panel admin belum dibangun sekarang, tetapi siapkan status **menunggu, disetujui, dan ditolak (dengan alasan)** serta kolom peninjau, waktu tinjau, dan alasan penolakan.
- **Bukti baru yang belum disetujui tidak boleh** dihitung sebagai bukti terverifikasi dan **tidak boleh** ditampilkan ke Customer sebagai bukti atau lencana keahlian. Hanya bukti berstatus disetujui yang boleh tampil publik.
- Tampilkan **status setiap bukti** kepada Mitra dengan lencana yang jelas, serta alasan penolakan bila ditolak dengan bahasa yang sopan.
- Bukti yang **sudah disetujui sebelumnya (dari proses register) tetap berlaku** dan tidak berubah status karena Mitra menambah bukti baru.

### 6.3 Menghapus Bukti
- Mitra dapat **membatalkan atau menghapus bukti berstatus menunggu atau ditolak**.
- Mitra **tidak boleh menghapus bukti yang sudah disetujui bila penghapusan membuat jumlah bukti terverifikasi turun di bawah syarat minimum tingkatnya** (foto, sertifikasi, dan video minimum sesuai tingkat yang sudah ditetapkan saat register). Backend adalah penentu akhir dan harus menolak dengan pesan yang jelas.
- Hapus file fisiknya dari penyimpanan saat bukti dihapus.

### 6.4 Tampilan
- Tampilkan bukti dalam kelompok **sertifikasi, foto, dan video** dengan jumlah dan status, tombol tambah, serta pratinjau (lightbox untuk foto dan pemutar untuk video). Tampilkan ringkasan pemenuhan syarat minimum tingkat agar Mitra tahu posisinya.

---

## 7. Username dan Password (Kedua Peran)

### 7.1 Username
- Periksa **bagaimana project saat ini memakai username**. Bila **belum ada konsep username**, tambahkan: kolom unik pada pengguna, **isi otomatis (backfill) untuk semua pengguna lama termasuk data dummy**, dan sesuaikan alur login agar **dapat menerima username** di samping pengenal login yang sudah ada tanpa merusak login yang berjalan. Catat semua penyesuaian di laporan.
- Aturan username: panjang wajar (misalnya 3 sampai 30 karakter), hanya huruf kecil, angka, titik, atau garis bawah, tidak diawali atau diakhiri karakter pemisah, **unik tanpa membedakan huruf besar kecil**, dan **tidak boleh memakai kata yang dicadangkan** (misalnya admin, support, qiw, dan sejenisnya).
- Sediakan **pengecekan ketersediaan lewat AJAX** dengan debounce, indikator loading, dan pesan jelas, namun **keunikan tetap divalidasi di backend**. Tangani kondisi balapan (dua orang mengambil username yang sama bersamaan) dengan benar.
- Pertimbangkan **pembatasan frekuensi pengubahan** username (misalnya batas jumlah ubah per periode) untuk mencegah penyamaran identitas. Tentukan nilainya dan jelaskan di laporan.
- Setelah username diubah, pastikan login berikutnya dan tampilan di aplikasi memakai username baru.

### 7.2 Password
- Wajib mengisi **password saat ini**, **password baru**, dan **konfirmasi password baru**.
- Kebijakan password **mengikuti aturan yang sudah dipakai saat register** (panjang minimum dan sebagainya). Password baru **tidak boleh sama** dengan password saat ini. Tampilkan **indikator kekuatan password** dan opsi lihat/sembunyikan password.
- Setelah password berhasil diubah, **cabut seluruh token Sanctum lain milik pengguna** (sesi di perangkat lain) dengan tetap mempertahankan sesi yang sedang dipakai.
- Terapkan **rate limiting** pada percobaan ubah password untuk mencegah tebakan password saat ini.
- Pesan kesalahan harus jelas, misalnya password saat ini salah, tanpa membocorkan informasi sensitif.

### 7.3 Perubahan Email dan Nomor WhatsApp
- **Email:** wajib **konfirmasi dengan password saat ini**. Email harus unik. Bila project sudah punya alur verifikasi email, ikuti alur itu untuk email baru. Bila belum, cukup konfirmasi password dan jelaskan keputusannya di laporan.
- **Nomor WhatsApp:** validasi format nomor Indonesia, **normalisasi ke satu format penyimpanan yang konsisten** (misalnya kode negara 62 tanpa angka nol di depan), tampilkan dengan format yang mudah dibaca, dan periksa keunikan sesuai aturan project. Verifikasi OTP tidak dibangun sekarang.

---

## 8. Dampak Perubahan Profil ke Seluruh Aplikasi

- Perubahan **nama tampilan dan foto profil** harus tercermin di seluruh aplikasi: top bar dan bubble chat, daftar percakapan, kartu dan detail katalog, navigasi, serta halaman profil. Pastikan **tidak ada data usang** akibat cache atau state lama di frontend maupun backend.
- Pesan chat lama tetap menampilkan identitas pengirim saat ini (nama dan foto terbaru), kecuali project sudah memakai pendekatan lain. Pilih satu pendekatan yang konsisten dan jelaskan di laporan.
- **Mitra yang berstatus pending atau belum disetujui tetap tidak muncul di katalog**, apa pun perubahan profilnya.
- Perubahan profil **tidak boleh mengubah status verifikasi** Mitra.

---

## 9. Instruksi Backend

Kamu boleh menambah migrasi, model, relasi, controller, request/validasi, resource/transformer JSON, policy, dan route API sesuai kebutuhan. Ikuti konvensi yang sudah ada.

### 9.1 Data
- Kembangkan struktur data yang ada (jangan menduplikasi) untuk menampung: username, nama tampilan, nomor WhatsApp ternormalisasi, foto profil (jalur relatif), serta bukti tambahan Mitra beserta status peninjauan.
- **Riwayat perubahan data sensitif** (email, nomor WhatsApp, username, password, alamat, foto profil): catat siapa, kapan, bagian apa yang diubah, dan nilai lama/baru **kecuali untuk password** (cukup catat bahwa password diubah). Hindari menyimpan data pribadi berlebihan di riwayat. Ini membantu admin menangani sengketa dan penyalahgunaan.
- Tambahkan index untuk kolom yang sering dicari atau harus unik (username, email, nomor WhatsApp).

### 9.2 Endpoint yang Dibutuhkan (nama mengikuti konvensi project)
- Mengambil profil milik pengguna yang sedang login (sesuai perannya).
- Memperbarui informasi pribadi, alamat, dan data fisik/pendukung (Mitra).
- Mengunggah dan mengganti foto profil, serta menghapus foto profil (hanya Customer).
- Memeriksa ketersediaan username dan mengubah username.
- Mengubah email dan nomor WhatsApp.
- Mengubah password.
- Khusus Mitra: daftar bukti, unggah bukti baru, dan hapus atau batalkan bukti.
- Menyajikan berkas (foto profil dan bukti) secara aman.
- Memakai kembali endpoint data wilayah dan pertanyaan data fisik yang sudah ada dari tahap register.

### 9.3 Keamanan dan Otorisasi
- **Profil selalu diambil dari pengguna yang terautentikasi** (token), bukan dari id yang dikirim di request. Pengguna tidak boleh membaca atau mengubah profil orang lain.
- Gunakan **policy** dan **daftar kolom yang diizinkan (whitelist)** pada setiap pembaruan. **Tolak upaya mengubah kolom terlarang** lewat request manual, seperti peran, status verifikasi, NIK, data KTP, tingkat dan jenis pekerjaan, status bukti, atau peninjau.
- Customer tidak dapat memakai endpoint khusus Mitra, dan sebaliknya.
- Validasi ketat semua input, escape teks yang ditampilkan, dan terapkan **rate limiting** pada unggah berkas, ubah password, ubah username, ubah email, dan pengecekan username.
- Data pribadi (email, nomor WhatsApp, alamat detail, data fisik) **tidak boleh bocor** ke pengguna lain lewat respons API, resource, event realtime, maupun log.

---

## 10. Data Dummy (Seeder)

Perbarui seeder agar fitur bisa diuji tanpa input manual:
- Semua akun Customer dan Mitra dummy yang sudah ada memiliki **username unik**, kontak yang valid, dan alamat yang lengkap. Seeder harus **tetap berjalan tanpa error dan tidak merusak data lama**, serta dapat dijalankan berulang.
- Pastikan data dummy Mitra yang sudah disetujui tetap disetujui, sehingga katalog dan chat berjalan seperti semula.
- Sediakan beberapa Mitra disetujui yang memiliki **bukti tambahan dengan status berbeda** (menunggu, disetujui, ditolak dengan alasan) untuk menguji tampilan dan aturan penghapusan.
- Sertakan satu Mitra berstatus pending untuk menguji batasan hak edit (bagian 4.7).
- Semua data dummy **rekaan** (tanpa data pribadi asli). Catat akun uji di laporan.

---

## 11. Panduan Pengujian

Uji minimal skenario berikut:

**Profil Mitra**
- Ubah nama tampilan, nomor WhatsApp, email, dan alamat domisili (dropdown bertingkat). Data tersimpan, tampil benar, dan **alamat KTP tidak berubah**.
- Data identitas terkunci (NIK sebagian, nama KTP, alamat KTP) tampil read-only dan **ditolak backend** saat dicoba diubah lewat request manual.
- Email dan nomor WhatsApp **tidak muncul** di respons yang dilihat Customer.
- Mitra tidak bisa menghapus foto profil, tetapi bisa menggantinya.

**Bukti dan sertifikasi**
- Tambah sertifikat, foto, dan video (≥ 15 detik) dengan progres dan pratinjau. Status awal **menunggu**, dan **tidak tampil** ke Customer.
- Tolak: file bukan gambar/video/PDF yang menyamar, ukuran melebihi batas, video di bawah 15 detik, dan bukti di luar bidang pekerjaan.
- Hapus bukti menunggu dan ditolak berhasil. Hapus bukti disetujui yang membuat jumlah di bawah syarat minimum **ditolak**.
- Mitra pending melihat bagian bukti hanya-baca.

**Customer**
- Edit informasi pribadi, kontak, dan alamat. Hapus dan ganti foto profil (kembali ke inisial saat dihapus).

**Foto profil (kedua peran)**
- Unggah valid: menjadi `.webp`, tersimpan di penyimpanan privat, bernama acak, tidak bisa diakses lewat URL publik atau tanpa izin, dan **file lama terhapus** saat diganti.
- Tolak file lebih dari 2 MB dan file bukan gambar.

**Username dan password**
- Username: format salah, sudah dipakai (termasuk beda huruf besar kecil), kata dicadangkan, pengecekan AJAX, dan login dengan username baru berhasil.
- Password: password saat ini salah, konfirmasi tidak cocok, password baru sama dengan lama, kebijakan password tidak terpenuhi, dan **sesi di perangkat lain tercabut** setelah berhasil.
- Email: butuh konfirmasi password, email duplikat ditolak.

**Dampak lintas aplikasi**
- Setelah nama dan foto diganti, tampilan di chat, daftar percakapan, katalog, dan navigasi ikut berubah tanpa data usang.
- Mitra pending tetap tidak muncul di katalog.

**Keamanan dan umum**
- Pengguna tidak bisa membaca atau mengubah profil pengguna lain, dan tidak bisa memakai endpoint peran lain.
- Tampilan responsif di mobile dan desktop, dengan state loading, kosong, dan error yang rapi.
- Tidak ada error di console browser, log Laravel, maupun respons API, dan data sensitif tidak muncul di log.

---

## 12. Laporan Akhir — Wajib Membuat `REPORT.md`

Setelah seluruh pengembangan **dan pengujian** selesai, AI Agent **wajib membuat `REPORT.md`**. Bila `REPORT.md` sudah ada dari tahap sebelumnya, **tambahkan bagian baru untuk tahap profil ini tanpa menghapus isi lama**. Laporan harus jujur, akurat, dan mencerminkan kondisi kode sebenarnya, dalam Bahasa Indonesia yang jelas.

### 12.1 Isi Minimal
1. **Ringkasan pekerjaan** dan status akhir (selesai, sebagian, atau belum).
2. **Daftar perubahan lengkap**, dipisahkan antara yang **dibuat baru** dan yang **diubah**, untuk migrasi, model, policy, controller, request/validasi, resource, route API, seeder, komponen dan halaman frontend, konfigurasi, dan dependensi. Untuk setiap item tulis: nama file, status (baru/diubah), **penjelasan fungsi dan alasannya**, dan untuk file yang diubah, apa yang berubah.
3. **Penjelasan setiap bagian profil**: apa yang bisa dan tidak bisa diubah per peran, beserta alasannya.
4. **Penjelasan nama tampilan dan nama sesuai KTP**, serta penyesuaian struktur data yang dilakukan.
5. **Penjelasan foto profil**: validasi, konversi WebP, penyimpanan privat, cara penyajian yang aman, dan penghapusan file lama.
6. **Penjelasan bukti dan sertifikasi tambahan**: aturan unggah, status peninjauan, aturan penghapusan terhadap syarat minimum, dan kesiapan untuk peninjauan admin.
7. **Penjelasan username dan password**: aturan username, penyesuaian login (bila ada backfill atau perubahan alur), pencabutan token, rate limiting, serta penanganan email dan nomor WhatsApp.
8. **Keputusan privasi dan keamanan**: data yang disembunyikan dari pengguna lain, whitelist kolom, riwayat perubahan, dan cara menjaga alamat KTP dan identitas tetap terkunci.
9. **Dampak ke fitur lain** (chat, katalog, navigasi, pencarian terdekat) dan cara menjaga data tidak usang.
10. **Keputusan desain dan asumsi** yang diambil, termasuk batas pembatasan ubah username.
11. **Kontrak API**: daftar endpoint beserta contoh parameter dan respons.
12. **Data dummy dan akun uji.**
13. **Cara menjalankan dan menguji**, beserta **hasil pengujian** untuk setiap skenario di bagian 11.
14. **Kepatuhan terhadap instruksi**: daftar centang yang mencocokkan setiap poin `INSTRUCTURE.md` dengan hasil (selesai/sebagian/tidak) dan catatan.
15. **Keterbatasan, masalah yang diketahui, dan saran tahap berikutnya** (misalnya panel admin untuk meninjau bukti baru, verifikasi OTP WhatsApp, dan alur verifikasi ulang data identitas).

### 12.2 Aturan Penulisan
- Jangan menyatakan sesuatu "selesai" bila belum benar-benar dibuat dan diuji. Sebutkan terus terang bagian yang gagal atau menyimpang beserta alasannya.
- Gunakan Markdown yang rapi (judul bertingkat, tabel, blok kode).
- **Jangan menyertakan rahasia atau data pribadi asli** (token, isi `.env`, NIK asli).

---

## 13. Checklist Penerimaan (Harus Lolos Semua)

- [ ] Semua file instruksi (`STYLE.md`, `STRUCTURE.md`, `.agents/`, dll.) dan tahap sebelumnya sudah dibaca dan diikuti.
- [ ] Halaman profil Mitra dan Customer tersedia, bagian-bagiannya tersimpan terpisah, responsif, dan sesuai `STYLE.md`.
- [ ] Mitra dapat mengubah nama tampilan, foto profil, email, nomor WhatsApp, alamat domisili, dan data fisik/pendukung.
- [ ] Customer dapat mengedit informasi pribadi, kontak, alamat, dan foto profilnya.
- [ ] Username dan password dapat diubah oleh kedua peran, dengan aturan dan keamanan sesuai bagian 7 (token lain dicabut setelah ganti password).
- [ ] Data identitas terverifikasi Mitra (NIK, KTP, nama sesuai KTP, alamat KTP) terkunci dan ditolak backend bila coba diubah.
- [ ] Foto verifikasi dan foto KTP dari register tidak tertimpa saat foto profil diganti.
- [ ] Foto profil: maksimal 2 MB, divalidasi frontend dan backend, diubah ke `.webp`, bernama acak, tersimpan di **penyimpanan privat**, disajikan aman, dan file lama dihapus saat diganti.
- [ ] Mitra tidak bisa menghapus foto profil; Customer bisa.
- [ ] Mitra disetujui dapat menambah sertifikasi, foto, dan video bukti (AJAX, validasi sesuai aturan register, durasi video ≥ 15 detik) yang berstatus **menunggu** dan tidak tampil publik sebelum disetujui.
- [ ] Penghapusan bukti terverifikasi yang menurunkan jumlah di bawah syarat minimum tingkat ditolak backend.
- [ ] Email dan nomor WhatsApp tidak pernah terlihat oleh pengguna lain.
- [ ] Hanya pemilik yang bisa membaca dan mengubah profilnya, dengan whitelist kolom dan policy yang benar.
- [ ] Perubahan nama dan foto tercermin di chat, katalog, dan navigasi tanpa data usang; status verifikasi tidak berubah karena edit profil.
- [ ] Seeder berjalan tanpa error, semua pengguna dummy memiliki username unik, dan dummy Mitra yang disetujui tetap berfungsi di katalog dan chat.
- [ ] Riwayat perubahan data sensitif tercatat tanpa menyimpan password.
- [ ] Tidak ada error di console browser, log Laravel, maupun respons API.
- [ ] **`REPORT.md` sudah dibuat/diperbarui**, akurat, dan memuat seluruh poin di bagian 12.