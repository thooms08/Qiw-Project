# INSTRUCTURE.md — Perbaikan Lanjutan Checkout dan Pembayaran DP QIW

Dokumen ini adalah instruksi untuk AI Agent agar memperbaiki **masalah yang masih terjadi pada halaman order (checkout) dan pembuatan pembayaran DP** pada platform jasa harian on-demand **QIW**. Fitur order dan pembayaran Xendit **sudah ada**. Pekerjaan kali ini **hanya** mencakup dua perbaikan di bagian 2, ditambah **commit, push, dan merge ke `main`** di bagian 6.

> **Fokus hanya pada perbaikan ini. Jangan mengubah, merapikan, atau merombak fitur lain.**

---

## 0. Aturan Wajib Sebelum Mulai Coding

1. **Baca dulu seluruh file instruksi dan lampiran yang disertakan** di perintah ini, di antaranya `STYLE.md`, `STRUCTURE.md`, folder `.agents/`, `REPORT.md` dan `XENDIT.md` dari tahap sebelumnya, serta file instruksi lain yang ada.
2. **Pelajari kode yang sudah ada secara langsung** (backend dan frontend) untuk alur checkout, pembuatan order, pembuatan invoice Xendit, dan penanganan webhook. Pahami cara kerjanya sekarang sebelum mengubah apa pun. Ikuti konvensi yang ada.
3. **Seluruh tampilan wajib mengikuti `STYLE.md`.**
4. Ikuti skill AI dan aturan di `.agents/`.
5. **Aturan bisnis lama tetap berlaku**: DP 40% untuk metode Xendit, tunai tanpa DP, semua nominal bilangan bulat Rupiah, perhitungan dilakukan di backend, webhook Xendit aman dan idempoten, secret key tidak pernah bocor, dan tidak ada batas jumlah pesanan aktif.
6. **Perbaikan sebelumnya pada area yang sama belum menyelesaikan masalah di pengujian pengguna.** Karena itu, **jangan menyimpulkan dari membaca kode saja**. Wajib **mereproduksi masalah**, menemukan **akar masalah yang sebenarnya**, memperbaikinya, lalu **membuktikan perbaikan berfungsi** pada aplikasi yang benar-benar berjalan (lihat bagian 1).
7. Setelah selesai, **perbarui `REPORT.md`** (dan `XENDIT.md` bila relevan) sesuai bagian 7. **Tambahkan** bagian baru, jangan menghapus isi lama.

---

## 1. Cara Kerja yang Diminta

1. **Reproduksi dulu.** Jalankan backend dan frontend, buka halaman order, dan ulangi gejala di bagian 2. Bila lingkungan tidak memungkinkan reproduksi penuh (misalnya tidak dapat menghubungi Xendit), tambahkan **pencatatan diagnostik yang aman** (bagian 3.2), dan jelaskan di laporan apa yang perlu dilakukan pengguna untuk mengirim log hasilnya.
2. **Periksa apakah perbaikan lama benar-benar terpakai.** Bandingkan cabang saat ini dengan `main`, dan pastikan aplikasi yang diuji pengguna (cabang `main` lewat URL ngrok) memang memuat kode terbaru: **build frontend terbaru, cache konfigurasi Laravel, dan cache peramban** dapat membuat perbaikan tampak tidak bekerja. Catat temuannya.
3. **Cari akar masalah** di backend dan frontend, telusuri alur datanya dari awal sampai akhir, dan **catat temuan** untuk laporan.
4. **Perbaiki sumbernya** dengan perubahan sekecil mungkin, tanpa refaktor besar.
5. **Uji** dan **uji ulang fitur di sekitarnya** (regresi) sebelum lanjut.

---

## 2. Gejala yang Dilaporkan

### 2.1 Error saat Memesan dengan Pembayaran Xendit
- Pada halaman order, saat menekan tombol pesan dan bayar DP, muncul pesan: **"Layanan pembayaran tidak dapat dihubungi. Coba lagi dalam beberapa saat."**
- Pengguna menyatakan kunci API sudah benar.
- Pengguna juga menyertakan hasil dari dashboard Xendit berikut: status **200**, waktu respons sekitar **4 detik**, isi `{"message": "Unknown external_id."}`.

**Penjelasan penting tentang hasil tersebut (jangan salah tafsir):**
- Hasil itu **bukan** respons Xendit terhadap pembuatan invoice. Itu **respons endpoint webhook milik aplikasi sendiri** terhadap **notifikasi uji** dari dashboard Xendit (tombol uji webhook), yang membawa data contoh dengan `external_id` yang memang tidak ada di database.
- Respons tersebut **wajar dan benar**: webhook menerima notifikasi yang valid tokennya, tetapi tidak menemukan order dengan id itu, lalu membalas dengan status sukses. **Jangan mengubah perilaku ini** dan **jangan menganggapnya penyebab error pembuatan pembayaran.** Webhook tetap harus membalas status sukses (2xx) untuk `external_id` yang tidak dikenal tanpa efek samping apa pun, agar uji webhook di dashboard lolos, dengan validasi token callback tetap berlaku.
- Waktu respons sekitar 4 detik cukup lambat untuk webhook. **Pastikan endpoint webhook membalas cepat** (lakukan pekerjaan berat lewat antrean bila perlu), dan catat penyebab kelambatan bila ditemukan (misalnya lazy loading, query berlebih, atau pemanggilan layanan luar di dalam webhook).

### 2.2 Tombol "Pesan dan Bayar DP" Menampilkan Rp 0 dan Tidak Tetap Terlihat
Berdasarkan tangkapan layar pengguna:
- **Rincian biaya (benar):** tarif **Rp 180.000 / hari**, durasi **1 hari**, total **Rp 180.000**, **DP sekarang (40%) Rp 72.000**, **sisa bayar tunai ke Mitra Rp 108.000**.
- **Tombol (salah):** tertulis **"Pesan dan Bayar DP Rp 0"** padahal ringkasan menunjukkan DP Rp 72.000. Jadi **perhitungan di ringkasan benar, tetapi tombol membaca nilai yang berbeda atau belum terisi.**
- **Tombol tidak tetap (fixed):** tombol tampak berada di aliran halaman biasa (di bawah checkbox syarat dan ketentuan, dengan ruang kosong di bawahnya), **tidak menempel di bagian bawah layar**.
- Checkbox syarat dan ketentuan sudah tercentang, dan kotak pengingat "Jangan bertransaksi di luar aplikasi..." tampil di atasnya.

**Kaitan yang perlu diperiksa:** bila nilai DP yang **dikirim saat membuat order** sama dengan yang dibaca tombol (Rp 0), maka **invoice Xendit mungkin dibuat dengan nominal 0 dan ditolak**, sehingga muncul pesan error 2.1 karena semua kegagalan dipetakan ke pesan yang sama. Periksa kemungkinan ini, tetapi **jangan menyimpulkan sebelum terbukti**.

---

## 3. Perbaikan A — Error "Layanan pembayaran tidak dapat dihubungi"

### 3.1 Temukan Akar Masalah
Pesan itu kemungkinan adalah **pesan umum yang menutupi beberapa penyebab berbeda**. Telusuri alur pembuatan order lalu pembuatan invoice, dan periksa kemungkinan berikut (ini daftar periksa, bukan kesimpulan):

- **Nominal tidak valid:** DP bernilai 0 atau di bawah batas minimum Xendit (lihat 2.2) sehingga Xendit menolak dengan kesalahan validasi.
- **Alamat pengalihan (redirect) tidak valid:** alamat sukses/gagal yang dikirim ke Xendit berasal dari konfigurasi yang kosong, berupa alamat lokal yang tidak diterima, atau tidak sesuai dengan alamat publik ngrok yang dipakai pengujian. Pastikan alamat dibentuk dari **konfigurasi yang benar dan dapat diubah** (bukan nilai yang ditanam di kode).
- **Format data invoice:** external id yang tidak sesuai aturan, deskripsi atau data pelanggan kosong atau berformat tidak valid, atau tipe data nominal salah (harus bilangan bulat).
- **Autentikasi atau izin:** kunci tidak terbaca dari konfigurasi (cache konfigurasi lama), kunci tidak memiliki izin yang dibutuhkan untuk membuat invoice, atau dashboard berada pada mode yang berbeda dengan kunci.
- **Jaringan dan lingkungan:** kegagalan sambungan, DNS, **sertifikat SSL (CA bundle) pada lingkungan PHP lokal**, ekstensi cURL tidak aktif, proxy, atau **timeout klien HTTP yang terlalu pendek**.
- **Konfigurasi dasar:** alamat dasar layanan Xendit salah atau memiliki karakter berlebih.
- **Penanganan error yang menyamarkan sebab:** semua kegagalan (termasuk respons 4xx dari Xendit yang sebenarnya sampai) dipetakan ke pesan "tidak dapat dihubungi".

Tentukan penyebab sebenarnya dengan bukti (respons status dan isi yang aman, atau pesan pengecualian), bukan dugaan.

### 3.2 Pencatatan Diagnostik yang Aman
- Catat di log kegagalan pembuatan invoice dengan **status HTTP, kode error, dan pesan dari Xendit**, **jenis pengecualian** (jaringan, timeout, SSL), id order, dan nominal.
- **Jangan pernah mencatat secret key, header otorisasi, token callback, atau data pribadi.**
- Log harus cukup agar pengguna bisa mengirim satu baris yang menjelaskan penyebab sebenarnya.

### 3.3 Perbaiki Penanganan Error
- **Bedakan jenis kegagalan** dan tampilkan pesan yang sesuai kepada pengguna tanpa membocorkan detail teknis:
  - **Gagal sambung atau timeout** (benar-benar tidak terhubung): pesan "tidak dapat dihubungi" boleh dipakai.
  - **Xendit menolak data (4xx)**: pesan bahwa pembayaran tidak dapat dibuat saat ini, tanpa menyalahkan koneksi pengguna, dan detail lengkap hanya di log.
  - **Masalah konfigurasi atau izin (401, 403)**: pesan umum yang aman ke pengguna dan detail jelas di log serta laporan.
- **Jangan menyisakan order setengah jadi.** Bila invoice gagal dibuat, order tidak boleh tertinggal berstatus menunggu pembayaran tanpa invoice. Pilih salah satu pendekatan yang konsisten dengan alur yang ada (batalkan pembuatan order dalam satu transaksi, atau simpan order dengan status yang jelas dan sediakan cara **mencoba lagi pembayaran** dari halaman pesanan). Pastikan percobaan ulang **tidak membuat order ganda**.
- Pastikan batas waktu (timeout) panggilan ke Xendit **wajar** (tidak terlalu pendek), dengan penanganan kegagalan yang rapi.

### 3.4 Perbaikan Penyebab
- Perbaiki **penyebab sebenarnya** yang ditemukan di 3.1. Bila penyebabnya DP bernilai 0, perbaikan utamanya ada di bagian 4.
- Tambahkan **pengaman di backend**: tolak pembuatan invoice bila nominal 0 atau di bawah batas minimum, dengan pesan yang jelas, dan **jangan pernah mengirim invoice bernilai 0 ke Xendit**.
- **Nominal invoice harus sama persis** dengan DP yang tampil dan tersimpan pada order.
- Bila penyebabnya **hanya dapat dibereskan oleh pengguna** (misalnya izin kunci, alamat publik ngrok, atau sertifikat SSL di komputer lokal), **jangan memaksakan solusi yang berbahaya** (misalnya mematikan verifikasi SSL secara permanen). Jelaskan langkah yang jelas dan aman untuk pengguna di `XENDIT.md` dan `REPORT.md`.

### 3.5 Hasil yang Diharapkan
Memesan dengan metode Xendit **berhasil membuat invoice** dan mengalihkan pengguna ke halaman pembayaran Xendit. Kegagalan apa pun menghasilkan pesan yang akurat dan log yang menjelaskan penyebabnya.

---

## 4. Perbaikan B — Tombol Pesan dan Bayar DP

### 4.1 Nominal DP pada Tombol Harus Benar
- **Temukan mengapa tombol membaca Rp 0** padahal ringkasan menampilkan Rp 72.000. Periksa: variabel atau state yang dipakai tombol dibanding yang dipakai ringkasan, nama atribut pada respons backend, nilai awal sebelum data dimuat, perbedaan tipe data (teks dan angka), serta apakah tombol dirender dengan data lama saat metode, durasi, atau satuan berubah. **Jangan menambal dengan menghitung ulang di tempat berbeda**; tombol dan ringkasan harus **memakai satu sumber nilai yang sama**.
- **Sumber kebenaran tunggal:** total, DP, dan sisa berasal dari **hasil hitung backend** (bukan dua perhitungan terpisah di frontend). Bila frontend memperlihatkan pratinjau, gunakan data dari backend atau rumus yang **identik** dengan backend, dan gunakan nilai yang sama untuk ringkasan, tombol, dan permintaan pembuatan order.
- Label tombol menampilkan DP yang benar dan terformat Rupiah (misalnya "Pesan dan Bayar DP Rp 72.000"), **berubah langsung** saat durasi, satuan, atau metode diubah, dan **tidak pernah menampilkan 0** kecuali memang tidak ada DP (metode tunai memakai label tunai tanpa angka DP).
- Sebelum data harga siap (misalnya sedang menghitung), tombol **nonaktif atau menampilkan indikator memuat**, bukan "Rp 0".
- **Verifikasi nilai yang dikirim ke backend saat order dibuat**: backend menghitung ulang dari data tarif dan durasi di server, tidak mempercayai angka dari frontend. Pastikan DP yang tersimpan pada order sama dengan yang tampil.
- Periksa **order lama** yang sudah tersimpan dengan DP 0 dan tangani agar tidak menimbulkan tagihan salah. Order yang sudah dibayar atau selesai tidak boleh berubah.

### 4.2 Tombol Harus Tetap Terlihat (Fixed)
- Buat **bilah aksi checkout yang benar-benar menempel di bagian bawah layar** sehingga tombol pesan/bayar **selalu terlihat tanpa menggulir**, di mobile dan desktop.
- Isi bilah: **ringkasan nominal yang dibayar sekarang**, **checkbox syarat dan ketentuan** (dengan tautan), dan **tombol aksi utama**. Dengan checkbox ikut berada di bilah, Customer tidak perlu menggulir untuk mencentang maupun membayar.
- **Temukan mengapa pendekatan sebelumnya tidak bekerja.** Penyebab umum yang perlu diperiksa: elemen berada di dalam wadah induk yang memiliki pengaturan gulir sendiri atau transformasi sehingga posisi tetap atau lengket (sticky) tidak berlaku terhadap layar; tata letak halaman memakai wadah gulir internal dan bukan gulir halaman; tinggi layar dihitung dengan cara yang tidak cocok untuk peramban ponsel; atau gaya tidak ikut dimuat (build lama). **Pasang bilah di tempat dalam struktur halaman yang membuatnya benar-benar menempel ke layar**, dan jelaskan perbaikannya di laporan.
- **Mobile:** menempel di bawah, **menghormati area aman perangkat**, tidak tertutup keyboard secara tidak wajar, dan **tidak bertumpuk dengan navigasi bawah** (sembunyikan navigasi bawah pada halaman checkout atau letakkan bilah sehingga keduanya tidak saling menutupi).
- **Desktop:** bilah bawah yang tetap atau kartu ringkasan yang menempel, sesuai `STYLE.md`.
- Beri **ruang kosong di bawah isi halaman** agar konten terakhir tidak tertutup.
- Bila tombol nonaktif, tampilkan **keterangan singkat alasannya**. Bila validasi gagal pada kolom di bagian atas, **gulir otomatis ke kolom bermasalah** dan tampilkan pesan.
- **Perilaku lain tidak boleh berubah:** validasi, pencegahan klik ganda, dan alur pembayaran tetap sama.
- Terapkan pola yang sama pada **dialog konfirmasi pembayaran DP dari riwayat pesanan** bila ada, tanpa mengubah logikanya.

### 4.3 Hasil yang Diharapkan
Untuk contoh pada gambar (tarif Rp 180.000 per hari, 1 hari), tombol bertuliskan **"Pesan dan Bayar DP Rp 72.000"**, selalu terlihat di bawah layar tanpa menggulir, dan nominal invoice Xendit yang dibuat juga **Rp 72.000**.

---

## 5. Panduan Pengujian

Uji pada aplikasi yang benar-benar berjalan (bila memungkinkan lewat alamat publik ngrok seperti yang dipakai pengguna), mode Test Xendit:

**Pembuatan pembayaran**
- Contoh gambar: tarif Rp 180.000 per hari, 1 hari. Total Rp 180.000, DP Rp 72.000, sisa Rp 108.000. Tombol menampilkan Rp 72.000, order tersimpan dengan DP 72.000, dan invoice Xendit berhasil dibuat senilai Rp 72.000 lalu pengguna dialihkan ke halaman pembayaran Xendit.
- Satuan menit, jam, dan hari dengan berbagai durasi: tombol, ringkasan, order, dan invoice konsisten. DP + sisa = total.
- Mengubah durasi, satuan, atau metode memperbarui label tombol seketika.
- Nominal 0 atau di bawah minimum **tidak** membuat invoice dan menampilkan pesan yang jelas.
- Kegagalan sambungan atau penolakan Xendit menghasilkan pesan yang sesuai jenisnya, log yang menjelaskan penyebab, dan **tidak menyisakan order setengah jadi**. Mencoba lagi tidak membuat order ganda.
- Bayar DP lewat halaman Xendit Test: status berubah lewat webhook seperti sebelumnya.
- **Webhook uji dari dashboard** (dengan `external_id` tidak dikenal) tetap membalas sukses tanpa efek samping, token salah tetap ditolak, dan waktu respons wajar.

**Tombol fixed**
- Di ponsel kecil, ponsel besar, tablet, dan desktop: tombol, ringkasan, dan checkbox selalu terlihat tanpa menggulir, tidak menutupi konten terakhir, tidak bertumpuk dengan navigasi bawah, dan tetap benar saat keyboard tampil.
- Validasi gagal menggulir ke kolom bermasalah. Klik ganda tetap menghasilkan satu order.
- Metode tunai: label tombol tunai, tidak ada angka DP, dan alur tetap benar.

**Regresi**
- Order tunai, pembatalan dan pengembalian dana, riwayat pesanan, chat, saldo, dan fitur lain **tetap berfungsi seperti sebelumnya**.
- Tidak ada error di console browser, log Laravel, maupun respons API, dan secret tidak muncul di log.

---

## 6. Commit, Push, dan Merge ke `main`

Pengguna menguji aplikasi di cabang **`main`** lewat URL ngrok, sehingga setelah perbaikan selesai dan **terbukti berfungsi**, lakukan langkah berikut. Pengguna sudah **mengizinkan** push dan merge ini.

1. **Periksa keadaan awal:** cabang saat ini, status perubahan, dan perubahan yang belum di-commit. Jangan menyertakan perubahan yang tidak berkaitan.
2. **Pastikan tidak ada rahasia yang ikut:** file `.env`, kunci, token, alamat ngrok pribadi, dan berkas log **tidak boleh masuk commit**. Alamat ngrok atau nilai lingkungan tidak ditulis permanen di kode (gunakan konfigurasi lingkungan).
3. **Jalankan pemeriksaan yang tersedia** (build frontend, pengujian, dan lint bila ada) dan pastikan lolos sebelum commit.
4. **Commit** dengan pesan yang jelas dan ringkas yang menjelaskan perbaikan (boleh dipecah menjadi beberapa commit yang logis).
5. **Push ke cabang saat ini.**
6. **Pindah ke `main`**, ambil pembaruan terbaru, lalu **merge cabang saat ini ke `main`** mengikuti kebiasaan project (misalnya merge commit atau fast-forward). Bila terjadi **konflik, selesaikan dengan hati-hati tanpa menghilangkan pekerjaan orang lain**, lalu pastikan build dan pengujian tetap lolos.
7. **Push `main`.**
8. **Larangan keselamatan:** **jangan memakai force push**, jangan menulis ulang riwayat, jangan menghapus cabang, dan jangan mengubah pengaturan repositori. Bila push ke `main` ditolak (misalnya cabang dilindungi, autentikasi tidak tersedia, atau konflik yang tidak dapat diselesaikan dengan aman), **berhenti, jangan mencari jalan pintas**, dan laporkan kondisinya beserta langkah yang perlu dilakukan pengguna.
9. **Langkah setelah merge untuk pengguna** (tuliskan di `REPORT.md` dan di ringkasan akhir): perintah yang perlu dijalankan agar `main` memakai kode terbaru, misalnya membersihkan cache konfigurasi Laravel, membangun ulang frontend, dan memulai ulang server atau pekerja antrean bila perlu.
10. Laporkan **nama cabang, hash commit, dan hasil push dan merge** di ringkasan akhir.

---

## 7. Pembaruan `REPORT.md` dan `XENDIT.md`

### 7.1 `REPORT.md` (Tambahkan Bagian Baru, Jangan Hapus Isi Lama)
Tambahkan bagian **"Perbaikan Lanjutan Checkout dan Pembayaran DP"** berisi:
1. Ringkasan dan status akhir setiap perbaikan.
2. **Hasil reproduksi** masalah dan **temuan apakah perbaikan lama sempat tidak terpakai** (misalnya cabang belum di-merge atau cache).
3. **Akar masalah** untuk (a) error pembuatan pembayaran, (b) tombol DP Rp 0, dan (c) tombol tidak fixed, di bagian mana (backend dan atau frontend), dan mengapa terjadi.
4. **Penjelasan bahwa respons "Unknown external_id" adalah respons webhook terhadap notifikasi uji** dan bukan penyebab error, serta hasil pemeriksaan waktu respons webhook.
5. **Daftar perubahan lengkap**, dipisahkan antara yang **baru** dan yang **diubah**, dengan nama file, penjelasan, dan alasan.
6. Perubahan penanganan error dan pencatatan log diagnostik.
7. **Hasil pengujian** setiap skenario bagian 5, termasuk bagian yang tidak dapat diuji beserta alasannya.
8. **Bukti fitur lain tidak terganggu** (hasil uji regresi).
9. **Hasil commit, push, dan merge** (cabang, hash, status) dan **langkah setelah merge** untuk pengguna.
10. Keterbatasan dan masalah yang diketahui.

Jujur dan sesuai kondisi kode. **Jangan menyertakan rahasia atau data pribadi asli.**

### 7.2 `XENDIT.md` (Perbarui Seperlunya, Jangan Hapus Isi Lama)
- Tambahkan penjelasan bahwa **hasil uji webhook dari dashboard dengan pesan "Unknown external_id" itu normal**, dan cara membedakannya dari kegagalan sesungguhnya.
- Tambahkan langkah pemecahan masalah untuk **gagal membuat invoice** (izin kunci, mode Test dan Live, alamat pengalihan, nominal minimum, sertifikat SSL pada PHP lokal, dan cache konfigurasi) bila relevan dengan temuan.
- Bila penyebabnya membutuhkan tindakan pengguna di dashboard atau komputer lokal, jelaskan langkahnya secara berurutan.
- **Jangan menuliskan nilai secret key atau token.**

---

## 8. Checklist Penerimaan (Harus Lolos Semua)

- [ ] Semua file instruksi dan kode yang ada sudah dibaca, masalah sudah **direproduksi**, dan akar masalahnya ditemukan dengan bukti, bukan dugaan.
- [ ] Sudah diperiksa apakah perbaikan lama belum terpakai di `main` (cabang, build, cache), dan hasilnya dicatat.
- [ ] Pembuatan invoice Xendit **berhasil** untuk contoh Rp 180.000 per hari (DP Rp 72.000), dan pengguna dialihkan ke halaman pembayaran.
- [ ] Pesan error **sesuai jenis kegagalan**, log diagnostik aman (tanpa secret), dan tidak ada order setengah jadi atau order ganda saat mencoba ulang.
- [ ] Invoice bernilai 0 atau di bawah minimum **tidak pernah dikirim** ke Xendit.
- [ ] Tombol menampilkan **DP yang benar dan sama** dengan ringkasan, data order, dan nominal invoice, serta berubah seketika dan tidak pernah menampilkan "Rp 0" yang keliru.
- [ ] Tombol (dengan ringkasan dan checkbox syarat) **benar-benar fixed** di bawah layar di mobile dan desktop, tanpa menutupi konten atau bertumpuk dengan navigasi.
- [ ] Webhook membalas sukses untuk `external_id` tidak dikenal tanpa efek samping, tetap menolak token salah, dan membalas cepat.
- [ ] **Fitur lain tidak terganggu** (hasil uji regresi tercatat).
- [ ] Tidak ada error di console browser, log Laravel, maupun respons API.
- [ ] Perubahan sudah di-commit tanpa rahasia, **di-push ke cabang saat ini, di-merge ke `main`, dan `main` di-push**, tanpa force push, dengan hash commit dan hasilnya dilaporkan.
- [ ] Langkah setelah merge untuk pengguna (cache, build, restart) tertulis jelas.
- [ ] **`REPORT.md` dan `XENDIT.md` sudah diperbarui** sesuai bagian 7, tanpa menghapus isi lama dan tanpa rahasia.