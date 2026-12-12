# INSTRUCTURE.md — Fitur Admin QIW

Dokumen ini adalah instruksi untuk AI Agent agar membangun **panel Admin** pada platform jasa harian on-demand **QIW**. Admin adalah pihak internal yang **memverifikasi Mitra, memantau transaksi, menangani pengembalian dana manual, dan mengatur parameter sistem**. Fitur Customer, Mitra, order, pembayaran, chat, profil, dan saldo **sudah ada**. Pekerjaan kali ini hanya menambah sisi Admin dan menyambungkannya ke data yang sudah ada.

> **Fokus hanya pada fitur Admin. Jangan mengubah atau merombak fitur lain.**

---

## 0. Aturan Wajib

1. **Baca dulu seluruh file instruksi dan lampiran yang disertakan**, di antaranya `STYLE.md`, `STRUCTURE.md`, folder `.agents/`, serta seluruh laporan tahap sebelumnya (`REPORT.md` dan berkas laporan lain). Semuanya adalah acuan utama.
2. **Pelajari kode yang sudah ada secara langsung** sebelum menulis apa pun: cara peran pengguna disimpan dan dicek, autentikasi Sanctum, status pendaftaran Mitra dan bukti tambahan, tabel pengaturan aplikasi, buku besar saldo, penarikan, pengembalian dana, penyimpanan berkas privat, komponen global, dan infrastruktur notifikasi realtime. **Gunakan ulang, jangan membuat duplikat.**
3. **Seluruh tampilan wajib mengikuti `STYLE.md`.** Ikuti skill AI dan aturan di `.agents/`.
4. **Fitur harus berjalan tanpa error sedikit pun** (console browser, log Laravel, respons API, migrasi, seeder).
5. **Aturan bisnis dan keamanan lama tetap berlaku**: semua nominal bilangan bulat Rupiah, buku besar saldo tidak boleh diubah, berkas privat hanya lewat endpoint terautentikasi, secret tidak bocor, dan email atau telepon pengguna tidak ditampilkan ke pihak yang tidak berwenang.
6. **Kerjakan bertahap sesuai bagian 3.** Lanjut ke tahap berikutnya hanya setelah tahap sebelumnya **lolos uji dan di-commit terpisah**. **Jangan push atau merge ke `main` kecuali diminta secara terpisah.**
7. Semua waktu yang tampil memakai zona **Asia/Jakarta (WIB)**.
8. Setelah selesai, **tambahkan bagian baru di `REPORT.md`** (jangan menghapus isi lama), sesuai bagian 9.

---

## 1. Ruang Lingkup

**Termasuk:**
- Akses khusus Admin dan tampilan panel Admin.
- Dashboard ringkasan.
- Verifikasi pendaftaran Mitra (semua tingkat).
- Peninjauan bukti dan sertifikasi tambahan Mitra.
- Kelola pengguna (lihat, tangguhkan, aktifkan).
- Pemantauan order dan transaksi.
- Pengembalian dana manual.
- Pengaturan sistem.
- **Jejak audit** untuk seluruh tindakan Admin.

**Tidak termasuk (jangan dibangun sekarang):**
- Penanganan sengketa dan kompensasi "Customer tidak ada di lokasi" (fiturnya belum dibangun).
- Pembagian peran Admin (verifikator, keuangan, dan sebagainya). Cukup **satu peran Admin**, tetapi rancang pengecekan akses lewat izin atau policy agar mudah dipecah nanti.
- Notifikasi email, ekspor laporan, dan grafik rumit (kartu ringkasan sederhana sudah cukup).

---

## 2. Persyaratan Umum Panel Admin

### Akses dan Keamanan
- Hanya pengguna berperan **Admin** yang dapat mengakses halaman dan API Admin. Terapkan pengecekan di **backend** (policy atau middleware) pada **setiap** endpoint Admin. Menyembunyikan menu di frontend saja tidak cukup.
- **Tidak ada pendaftaran Admin lewat aplikasi.** Akun Admin dibuat lewat seeder atau perintah khusus. Admin masuk lewat alur login yang ada, lalu diarahkan ke panel Admin sesuai perannya. Pengguna non-Admin yang membuka alamat Admin ditolak dengan halaman yang rapi.
- **Rate limiting** pada login dan endpoint sensitif tetap berlaku.
- **Berkas identitas dan bukti** (KTP, selfie, foto, video, sertifikasi) disajikan **hanya lewat endpoint terautentikasi** untuk Admin, dari penyimpanan privat. **NIK** ditampilkan **disamarkan di daftar** dan **lengkap hanya di halaman verifikasi**. Catat di jejak audit bahwa Admin membuka data identitas tertentu.
- Admin tidak pernah melihat password, token, atau secret apa pun.

### Jejak Audit (Wajib Sejak Awal)
Setiap tindakan Admin yang mengubah data (setujui, tolak, tangguhkan, aktifkan, ubah pengaturan, tandai refund selesai) **wajib dicatat permanen**: siapa, kapan, jenis tindakan, objek yang dituju, **alasan** (bila ada), dan nilai sebelum dan sesudah untuk perubahan pengaturan. Catatan ini **tidak dapat diubah atau dihapus**. Sediakan halaman untuk melihatnya (tahap 3).

### Antarmuka
- Tata letak panel Admin yang rapi dengan **navigasi samping** (desktop) dan versi ringkas di layar kecil, sesuai `STYLE.md`.
- Tabel dengan **pencarian, filter, urutan, dan pagination**, halaman detail, **dialog konfirmasi** untuk semua tindakan yang mengubah data, dan **alasan wajib** untuk penolakan dan penangguhan.
- State loading, kosong, dan error yang rapi serta pesan kesalahan per kolom dari validasi API.
- Setiap tindakan Admin harus **aman dari klik ganda dan kondisi balapan** (misalnya dua Admin menyetujui pendaftaran yang sama): gunakan transaksi dan penguncian baris, dan tolak dengan pesan jelas bila status sudah berubah.

---

## 3. Tahapan Pengerjaan

### Tahap 1 — Fondasi dan Verifikasi Mitra
1. **Akses Admin**, tata letak panel, dan **pencatatan jejak audit** (infrastrukturnya, agar tindakan berikutnya otomatis tercatat).
2. **Dashboard ringkasan** (kartu sederhana): pendaftaran Mitra menunggu, bukti tambahan menunggu, jumlah Customer dan Mitra aktif, order aktif, order selesai, pengembalian dana manual yang menunggu, dan total komisi yang tercatat. Setiap kartu menautkan ke daftar terkait.
3. **Verifikasi pendaftaran Mitra:**
   - **Daftar** pendaftaran dengan filter status (menunggu, disetujui, ditolak) dan tingkat (Umum, Menengah, Tinggi), pencarian nama, dan urutan terlama dulu untuk yang menunggu.
   - **Halaman detail**: identitas (nama, NIK lengkap, tempat dan tanggal lahir, jenis kelamin), alamat KTP dan domisili, jenis pekerjaan dan tingkat, jawaban data fisik, serta **seluruh berkas** dengan penampil yang nyaman (foto dengan pembesaran, pemutar video, pratinjau PDF).
   - **Daftar periksa persyaratan per tingkat** yang dihitung otomatis dari data (jumlah foto, sertifikasi, video, dan durasi video terhadap syarat minimum tingkatnya), agar Admin langsung melihat apa yang kurang. Pada Umum diperiksa KTP, selfie, foto, dan video. Pada Menengah ditambah sertifikasi. Pada Tinggi, sertifikasi dan seluruh bukti.
   - **Setujui**: status menjadi disetujui, Mitra **muncul di katalog** dan dapat menerima order, serta **Mitra diberi tahu** lewat notifikasi di aplikasi.
   - **Tolak**: **alasan wajib**, status menjadi ditolak, alasan **tampil kepada Mitra** dengan bahasa yang sopan, dan Mitra diberi tahu.
   - Gunakan struktur status, kolom peninjau, waktu tinjau, dan alasan penolakan yang **sudah disiapkan** pada tahap register. Tambahkan seperlunya.
   - Pastikan **Mitra dummy lama tetap disetujui** dan katalog serta chat tidak terganggu.

### Tahap 2 — Bukti Tambahan, Pengguna, dan Pemantauan Order
4. **Peninjauan bukti dan sertifikasi tambahan Mitra** (dari profil): daftar dengan filter status, detail dengan penampil berkas, **setujui atau tolak (alasan wajib)**. Mitra diberi tahu. Hanya bukti berstatus disetujui yang tampil kepada Customer, sesuai aturan yang sudah ada.
5. **Kelola pengguna:** daftar Customer dan Mitra dengan pencarian dan filter, halaman detail ringkas (data profil non-sensitif, status akun, ringkasan aktivitas seperti jumlah order). Tombol **Tangguhkan** (alasan wajib) dan **Aktifkan kembali**.
   - Akun yang **ditangguhkan tidak dapat login** dan **Mitra yang ditangguhkan tidak tampil di katalog serta tidak dapat menerima order baru**. **Order yang sedang berjalan tidak boleh rusak**: tampilkan peringatan kepada Admin bila pengguna masih punya order aktif.
   - Admin tidak dapat menangguhkan akun Admin lain atau dirinya sendiri.
6. **Pemantauan order dan transaksi** (hanya-baca): daftar semua order dengan filter (status, metode pembayaran, rentang tanggal, kode order), halaman detail (rincian biaya, status dan riwayat status, pembayaran, pengembalian dana, bukti foto, serta ETA), dan ringkasan pembayaran. Tampilkan **penanda order bermasalah**, misalnya order yang selesai tanpa bukti Customer atau Mitra yang jauh dari lokasi saat memulai, bila datanya sudah tersedia. **Jangan menampilkan email dan telepon pengguna.**

### Tahap 3 — Refund Manual, Pengaturan, dan Audit
7. **Pengembalian dana manual:** daftar pengembalian dana yang ditandai memerlukan proses manual (channel tidak mendukung pengembalian via API). Admin melihat nominal, order, dan metode pembayaran, memprosesnya di luar aplikasi (dashboard penyedia pembayaran), lalu **menandai selesai** dengan **catatan atau nomor referensi wajib**. Status pada order dan tampilan Customer ikut diperbarui. Tindakan idempoten.
8. **Pengaturan sistem:** kelola nilai yang sudah ada pada tabel pengaturan aplikasi, dikelompokkan dan **divalidasi**: persentase komisi (tidak boleh melebihi DP), batas minimum penarikan, konstanta ETA, batas waktu respons Mitra dan pembayaran, serta saklar pembatasan bisnis. Tampilkan nilai sekarang, deskripsi, dan satuan. **Setiap perubahan dicatat di jejak audit** (nilai sebelum dan sesudah) dan berlaku tanpa merusak order yang sudah berjalan.
9. **Halaman jejak audit:** daftar seluruh tindakan Admin dengan filter (Admin, jenis tindakan, rentang tanggal) dan detail, **hanya-baca**.
10. **Pantau penarikan saldo** (bila fitur penarikan sudah ada): daftar penarikan dengan status, dan rekening yang ditandai karena nama tidak cocok dengan KTP. Hanya-baca pada tahap ini.

---

## 4. Data Dummy (Seeder)

Perbarui seeder tanpa merusak data yang ada:
- **Satu akun Admin dummy** (kredensial rekaan, dicatat di laporan).
- Pendaftaran Mitra berstatus menunggu pada **ketiga tingkat** dengan berkas dummy (lewat alur penyimpanan privat yang sama), serta beberapa yang disetujui dan ditolak (dengan alasan).
- Bukti tambahan Mitra berstatus menunggu, disetujui, dan ditolak.
- Customer dan Mitra dengan beragam status akun, termasuk satu yang ditangguhkan.
- Pengembalian dana yang memerlukan proses manual, dan order dengan penanda bermasalah.
- Semua data **rekaan**, seeder aman dijalankan berulang, dan tidak memanggil layanan pembayaran sungguhan.

---

## 5. Pengujian

Uji minimal:
- **Akses:** non-Admin dan pengguna tanpa login ditolak di semua halaman dan endpoint Admin, termasuk lewat panggilan API langsung.
- **Verifikasi Mitra:** daftar periksa persyaratan sesuai tingkat, setujui membuat Mitra muncul di katalog dan menerima order, tolak mewajibkan alasan dan alasan tampil kepada Mitra, serta persetujuan ganda atau bersamaan ditangani. Berkas hanya terbuka untuk Admin.
- **Bukti tambahan:** setujui dan tolak berpengaruh pada tampilan publik sesuai aturan.
- **Penangguhan:** akun ditangguhkan tidak bisa login, Mitra hilang dari katalog dan tidak menerima order baru, order berjalan tidak rusak, dan aktivasi kembali memulihkan.
- **Refund manual:** ditandai selesai dengan referensi wajib, status tampil benar, dan tidak bisa diproses dua kali.
- **Pengaturan:** validasi menolak nilai tidak masuk akal, perubahan tercatat di audit, dan order berjalan tidak terganggu.
- **Audit:** setiap tindakan di atas muncul di jejak audit lengkap dengan alasan, dan catatan tidak dapat diubah.
- **Regresi:** login, katalog, pencarian, chat, order, pembayaran, riwayat, profil, dan saldo **tetap berfungsi seperti sebelumnya**.
- Tampilan responsif, tanpa error di console browser maupun log Laravel, dan tanpa data sensitif di log.

---

## 6. Checklist Penerimaan

- [ ] Semua instruksi, laporan sebelumnya, dan kode yang ada sudah dibaca dan dipakai ulang tanpa duplikasi.
- [ ] Akses Admin dijaga di backend, tanpa pendaftaran Admin lewat aplikasi, dan akun Admin dummy tersedia.
- [ ] Jejak audit mencatat semua tindakan Admin secara permanen dan dapat dilihat.
- [ ] Dashboard ringkasan menampilkan angka yang benar dan menautkan ke daftar terkait.
- [ ] Verifikasi pendaftaran Mitra lengkap: daftar, detail, penampil berkas aman, daftar periksa per tingkat, setujui dan tolak (alasan wajib), serta notifikasi ke Mitra.
- [ ] Peninjauan bukti tambahan, kelola pengguna (tangguhkan dan aktifkan), dan pemantauan order berfungsi sesuai bagian 3.
- [ ] Refund manual dan pengaturan sistem berfungsi, tervalidasi, idempoten, dan tercatat di audit.
- [ ] NIK disamarkan di daftar, email dan telepon tidak tampil, dan berkas hanya lewat endpoint terautentikasi.
- [ ] Fitur lain tidak terganggu dan Mitra dummy lama tetap berfungsi.
- [ ] Seeder berjalan tanpa error, dan tidak ada error di console browser maupun log Laravel.
- [ ] Setiap tahap di-commit terpisah setelah lolos uji, tanpa push atau merge ke `main`.
- [ ] **`REPORT.md` sudah diperbarui** sesuai bagian 9.

---

## 9. Laporan Akhir

Tambahkan bagian baru **"Fitur Admin"** di `REPORT.md` tanpa menghapus isi lama. Isinya singkat dan jujur:
1. Status tiap tahap dan setiap butir pekerjaan (selesai, sebagian, atau ditunda), beserta hash commit per tahap.
2. Daftar file baru dan file yang diubah, dengan penjelasan singkat fungsi dan alasannya.
3. Cara akses Admin (akun dummy, alamat halaman) dan **cara kerja pengecekan akses**.
4. Keputusan desain dan asumsi (misalnya struktur izin, dan cara penangguhan memengaruhi katalog dan order berjalan).
5. Daftar endpoint Admin (ringkas).
6. Hasil pengujian dan hasil uji regresi.
7. Keterbatasan dan saran tahap berikutnya (misalnya pembagian peran Admin, sengketa dan kompensasi, serta notifikasi email).

**Jangan menyertakan rahasia atau data pribadi asli.**