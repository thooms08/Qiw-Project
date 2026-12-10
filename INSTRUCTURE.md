# INSTRUCTURE.md — Perbaikan Fitur Order, Pembayaran, Chat Order, dan Saldo QIW

Dokumen ini adalah instruksi untuk AI Agent agar **memperbaiki dan menyempurnakan fitur order yang sudah dibangun** pada platform jasa harian on-demand **QIW**. Fitur order, pembayaran Xendit, riwayat pesanan, dan saldo Mitra **sudah ada dan berjalan**. Pekerjaan kali ini **terbatas pada enam poin perbaikan** di bagian 2, di sisi **backend dan frontend**.

> **Prinsip utama: fokus hanya pada enam poin ini dan jangan mengganggu fitur lain.** Jangan merombak, merapikan, atau mengubah bagian yang tidak terkait.

---

## 0. Aturan Wajib Sebelum Mulai Coding

1. **Baca dulu seluruh file instruksi dan lampiran yang disertakan** di perintah ini, di antaranya `STYLE.md`, `STRUCTURE.md`, folder `.agents/`, `REPORT.md` dan `XENDIT.md` dari tahap sebelumnya, serta file instruksi lain yang ada. Semuanya adalah acuan utama.
2. **Pelajari kode yang sudah ada secara langsung** (backend dan frontend) untuk fitur order, pembayaran, riwayat pesanan, chat, dan saldo. Pahami bagaimana fitur tersebut bekerja sekarang sebelum mengubah apa pun. Ikuti konvensi yang ada.
3. **Seluruh tampilan wajib mengikuti `STYLE.md`.**
4. Ikuti skill AI dan aturan di `.agents/`.
5. **Fitur harus berjalan lancar tanpa error sedikit pun** (console browser, log Laravel, respons API, migrasi, seeder). Fitur ini menyangkut uang, jadi ketelitian lebih penting daripada kecepatan.
6. **Aturan bisnis lama yang tidak disebut di dokumen ini tetap berlaku**, misalnya: DP 40% untuk metode Xendit, tunai tanpa DP, semua nominal bilangan bulat Rupiah, perhitungan dilakukan di backend, mesin status order, webhook Xendit yang aman dan idempoten, pengembalian dana otomatis, penyimpanan berkas privat, kerahasiaan secret key, dan privasi data Customer.
7. **Setelah selesai, perbarui `REPORT.md` dan `XENDIT.md`** sesuai bagian 9. **Tambahkan** bagian baru, jangan menghapus isi lama.

---

## 1. Cara Kerja yang Diminta (Identifikasi Dulu, Perbaiki Seminimal Mungkin)

Untuk **setiap poin** di bagian 2:

1. **Identifikasi akar masalah** di backend **dan** frontend. Telusuri alur datanya dari awal sampai akhir (database, perhitungan, resource/respons API, state dan tampilan di frontend). Jangan menebak atau menambal gejala.
2. **Catat temuan** (apa penyebabnya, di bagian mana, dan mengapa) untuk dimasukkan ke `REPORT.md`.
3. **Perbaiki sumbernya** dengan perubahan sekecil dan seterarah mungkin. Hindari refaktor besar, penggantian nama massal, atau perubahan gaya yang tidak diminta.
4. **Uji poin tersebut dan uji ulang fitur di sekitarnya** (regresi) sebelum lanjut ke poin berikutnya.
5. Bila perbaikan menuntut perubahan yang menyentuh fitur lain, **batasi dampaknya**, pastikan fitur lain tetap berfungsi sama, dan jelaskan di laporan.

---

## 2. Daftar Perbaikan

| No | Masalah atau Permintaan | Sisi |
|---|---|---|
| 1 | Customer dibatasi jumlah pesanan aktif (muncul pesan "Kamu sudah memiliki 3 pesanan aktif..."). Batas ini harus dihapus. | Backend + Frontend |
| 2 | Tombol bayar DP menampilkan angka **0**, padahal seharusnya 40% dari total. | Backend + Frontend |
| 3 | Tombol konfirmasi/bayar pada halaman checkout harus **tetap terlihat (fixed)** tanpa perlu menggulir. | Frontend |
| 4 | Di riwayat pesanan, Customer harus bisa **mengubah metode pembayaran dari tunai menjadi DP**. | Backend + Frontend |
| 5 | Mitra **tidak bisa mengeklik** tombol "Chat dengan Customer" di riwayat pesanan. | Backend + Frontend |
| 6 | Mitra **tidak bisa menarik saldo**. Tombol tarik saldo harus selalu tampil (nonaktif bila belum memenuhi batas minimum, disertai keterangan batasnya). | Backend + Frontend |

---

## 3. Perbaikan 1 — Hapus Batas Pesanan Aktif

### Masalah
Saat checkout, Customer yang masih punya layanan belum selesai ditolak dengan pesan bahwa ia sudah memiliki 3 pesanan aktif. **Pembatasan ini tidak diperlukan.** Customer bebas memesan layanan berapa kali pun.

### Yang Harus Dilakukan
- **Hapus aturan batas jumlah pesanan aktif** di **backend** (validasi, aturan pembuatan order, nilai konfigurasi/pengaturan yang terkait) **dan di frontend** (pengecekan, pesan peringatan, dan penonaktifan tombol yang bergantung padanya).
- Pastikan **tidak ada pembatasan jumlah order lain yang tersisa** yang menghasilkan efek serupa (misalnya batas terpisah untuk order berstatus menunggu). Telusuri semua tempat yang mungkin menghitung order aktif.
- Hapus atau sesuaikan **teks yang menyebut batas ini** di mana pun (pesan antarmuka, dan isi syarat dan ketentuan bila ada), agar konsisten.
- **Yang tidak boleh berubah:** pencegahan **pengiriman ganda yang tidak disengaja** (klik dua kali pada tombol pesan menghasilkan satu order, bukan dua), dan aturan lain seperti pembatasan pembatalan harian (kecuali memang terbukti menjadi sumber pesan yang sama). Pembatasan melawan klik ganda **bukan** pembatasan jumlah pesanan.
- Bersihkan nilai pengaturan atau konfigurasi yang tidak terpakai agar tidak membingungkan di kemudian hari.

### Hasil yang Diharapkan
Customer dengan banyak pesanan aktif tetap dapat membuat pesanan baru tanpa pesan penolakan, dan seluruh alur (tunai maupun Xendit) berjalan normal.

---

## 4. Perbaikan 2 — Nominal DP Menampilkan 0

### Masalah
Pada tombol pembayaran DP tertulis **0**, padahal DP seharusnya **40% dari total biaya**.

### Yang Harus Dilakukan
- **Telusuri akar masalah di seluruh rantai nilai DP**: perhitungan total (tarif, satuan menit/jam/hari, durasi), perhitungan DP, penyimpanan di order, respons API, dan pembacaan serta tampilan di frontend. Beberapa kemungkinan yang perlu diperiksa (bukan kesimpulan):
  - Persentase DP tidak terbaca (nilai pengaturan kosong atau tidak ter-seed sehingga dianggap 0).
  - Total biaya bernilai kosong atau 0 karena konversi satuan atau durasi.
  - Perbedaan nama atribut antara respons backend dan kode frontend (misalnya penamaan berbeda), atau tipe data teks dan angka yang tercampur.
  - State frontend tidak diperbarui saat metode, durasi, atau satuan diubah.
  - Nilai DP tidak tersimpan pada order saat dibuat.
- **Sumber kebenaran tunggal:** nominal total, DP, dan sisa **dihitung di backend**. Disarankan frontend menampilkan angka dari **hasil hitung backend** (misalnya lewat endpoint penghitung/ringkasan harga) agar tampilan tidak bisa berbeda dari angka yang sebenarnya ditagih. Bila frontend tetap menghitung sendiri untuk pratinjau, rumus dan pembulatannya harus **identik** dengan backend.
- Aturan angka yang harus terpenuhi: DP = 40% dari total (dibulatkan sesuai aturan yang sudah ada), sisa = total dikurangi DP, **DP + sisa selalu sama dengan total**, semuanya bilangan bulat Rupiah.
- **Label tombol** menampilkan nominal DP yang benar dan terformat Rupiah (misalnya "Bayar DP Rp 40.000"), dan **berubah langsung** saat durasi, satuan, atau metode diubah. Untuk metode tunai, label menjelaskan pembayaran tunai di tempat tanpa angka DP.
- **Nominal yang dikirim ke Xendit harus sama persis** dengan DP yang tampil dan tersimpan pada order. Tambahkan **pengaman di backend**: tolak pembuatan pembayaran Xendit bila DP bernilai 0 atau di bawah batas minimum, dengan pesan yang jelas, dan jangan pernah membuat invoice bernilai 0.
- Tambahkan **validasi total**: order tidak boleh dibuat bila total bernilai 0 atau negatif (misalnya tarif atau durasi tidak valid).
- **Data lama yang sudah terlanjur salah** (order dengan DP 0 yang belum dibayar) perlu ditangani: koreksi nilainya atau tandai agar tidak menimbulkan tagihan salah. Pastikan **order yang sudah dibayar atau selesai tidak berubah nominalnya**. Jelaskan penanganannya di laporan.

### Hasil yang Diharapkan
Untuk berbagai kombinasi satuan dan durasi, tombol, ringkasan biaya, data order, dan nominal invoice Xendit menunjukkan angka DP yang sama dan benar (40%).

---

## 5. Perbaikan 3 — Tombol Checkout Tetap Terlihat (Fixed)

### Masalah
Customer harus menggulir halaman untuk menemukan tombol konfirmasi pembayaran.

### Yang Harus Dilakukan
- Buat **bilah aksi checkout yang tetap menempel (fixed/sticky)** sehingga tombol pesan/bayar **selalu terlihat tanpa menggulir**, baik di mobile maupun desktop.
- Isi bilah aksi: **ringkasan nominal yang relevan** (total, serta jumlah yang dibayar sekarang), **checkbox persetujuan syarat dan ketentuan** (dengan tautan ke halamannya), dan **tombol aksi utama**. Dengan checkbox ikut berada di bilah yang tetap terlihat, Customer **tidak perlu menggulir** untuk mencentang atau membayar.
- **Mobile:** bilah menempel di bagian bawah layar, **menghormati area aman perangkat** (notch/gesture bar), tidak tertutup keyboard secara tidak wajar, dan **tidak bertumpuk dengan navigasi bawah**. Pada halaman checkout, navigasi bawah boleh disembunyikan atau bilah aksi diletakkan sehingga keduanya tidak saling menutupi.
- **Desktop:** gunakan bilah bawah yang tetap atau kartu ringkasan yang menempel (sticky) di samping, sesuai pola tata letak yang paling sesuai dengan `STYLE.md`.
- Beri **ruang kosong di bawah isi halaman** agar konten terakhir tidak tertutup bilah aksi.
- Bila tombol nonaktif (misalnya belum mencentang syarat), tampilkan **keterangan singkat alasannya** di dekat tombol. Bila validasi gagal pada kolom di bagian atas halaman, **gulir otomatis ke kolom bermasalah** dan tampilkan pesan, agar pengguna tidak bingung.
- Pastikan **perilaku lain tidak berubah**: validasi, pencegahan klik ganda, dan alur pembayaran tetap sama.
- Terapkan pola yang sama (tombol aksi utama tetap terlihat) pada **dialog atau halaman konfirmasi pembayaran DP** yang dibuat di perbaikan 4 dan **formulir penarikan** di perbaikan 6, bila isinya cukup panjang untuk menggulir.

### Hasil yang Diharapkan
Customer dapat memesan atau membayar kapan saja tanpa menggulir mencari tombol, di semua ukuran layar.

---

## 6. Perbaikan 4 — Ubah Metode Pembayaran dari Tunai ke DP (Riwayat Pesanan)

### Kebutuhan
Pada halaman **riwayat pesanan Customer**, order yang **awalnya bermetode tunai** dapat **diubah menjadi bayar DP (Xendit)**. Perubahan **hanya satu arah (tunai ke DP)**. Order yang awalnya DP tidak dapat diubah menjadi tunai.

### Kapan Boleh Diubah
- Order bermetode tunai dan **belum final**, yaitu status **menunggu konfirmasi, dalam perjalanan, atau sedang diproses**.
- **Tidak boleh** untuk order yang sudah selesai, dibatalkan, ditolak, atau gagal/kedaluwarsa, dan tidak boleh bila sudah bermetode DP.
- Bila ada keputusan lain yang lebih tepat terhadap status yang diizinkan, jelaskan alasannya di laporan. Backend adalah penentu akhir, bukan hanya tampilan tombol.

### Alur
1. Pada kartu dan detail order di riwayat (tab yang relevan), tampilkan aksi **"Ubah ke Bayar DP"** hanya bila memenuhi syarat.
2. Tampilkan **dialog konfirmasi** yang jelas: total biaya, **DP 40% yang akan dibayar sekarang**, **sisa 60% yang dibayar tunai ke Mitra setelah selesai**, dan konsekuensinya. Tombol aksi utama pada dialog tetap terlihat (lihat perbaikan 3).
3. Backend membuat **invoice Xendit senilai DP**, dihitung ulang dari data order di server (bukan dari frontend), lalu Customer diarahkan ke halaman pembayaran Xendit dan kembali ke halaman status order.
4. **Status order utama tidak berubah** selama menunggu pembayaran DP. Order tetap berada pada status sebelumnya (misalnya dalam perjalanan) agar alur Mitra tidak terganggu. Lacak proses ini lewat **status pembayaran terpisah** (misalnya "menunggu pembayaran DP").
5. Setelah **webhook (atau pengecekan server)** mengonfirmasi DP dibayar, barulah order **berubah menjadi metode DP**: DP dan sisa tercatat, dan status pembayaran menjadi DP dibayar.
6. Bila invoice **kedaluwarsa, ditutup, atau tidak dibayar**, order **tetap bermetode tunai tanpa perubahan apa pun**, dan Customer dapat mencoba lagi.

### Aturan Penting
- **Satu invoice terbuka pada satu waktu** untuk perubahan ini. Bila sudah ada invoice yang masih berlaku, lanjutkan pembayaran itu (jangan membuat invoice baru). Klik ganda tidak boleh menghasilkan invoice ganda.
- Aksi **idempoten** dan aman dari kondisi balapan (misalnya order diselesaikan atau dibatalkan tepat saat DP dibayar), dengan penguncian baris dan transaksi seperti pada mesin status yang ada.
- **Bila order menjadi selesai, dibatalkan, atau tidak aktif saat invoice DP masih terbuka**, tutup invoice itu. **Bila DP terlanjur dibayar setelah order tidak aktif, kembalikan dana otomatis** dengan mekanisme pengembalian dana yang sudah ada.
- **Dampak keuangan mengikuti metode saat order selesai.** Bila DP sudah dibayar sebelum selesai, penyelesaian keuangan memakai jalur metode DP (saldo Mitra dikredit sebesar DP dikurangi komisi, sisa dibayar tunai ke Mitra). Bila tidak, memakai jalur tunai. Pastikan **tidak ada kredit atau komisi ganda** dan penyelesaian tetap idempoten.
- Setelah beralih ke DP, **aturan pembatalan dan pengembalian dana** yang sudah ada berlaku untuk order itu (misalnya penolakan atau pembatalan oleh Mitra mengembalikan DP otomatis).
- **Sisi Mitra ikut menyesuaikan:** Mitra diberi tahu realtime bahwa Customer beralih ke DP dan DP telah dibayar, dan **layar konfirmasi selesai Mitra menampilkan jumlah tunai yang harus diterima sesuai metode terbaru** (60% setelah DP dibayar, bukan 100%).
- **Catat riwayat perubahan metode** (siapa, kapan, dari apa ke apa) pada order.
- Persetujuan syarat dan ketentuan versi yang berlaku tetap tercatat. Tidak perlu persetujuan ulang kecuali versi syarat berubah.
- Hormati nominal minimum Xendit. Bila DP di bawah batas minimum, tampilkan penjelasan yang jelas dan jangan tawarkan aksi ini.

### Hasil yang Diharapkan
Customer dengan order tunai yang masih aktif dapat membayar DP 40% dari riwayat pesanan, dan sistem (status, saldo, tampilan Mitra, serta pengembalian dana) tetap konsisten.

---

## 7. Perbaikan 5 — Tombol "Chat dengan Customer" pada Riwayat Mitra

### Masalah
Di halaman riwayat pesanan sisi Mitra, tombol **"Chat dengan Customer"** tidak bisa diklik.

### Yang Harus Dilakukan
- **Identifikasi akar masalah** di frontend dan backend. Beberapa kemungkinan (bukan kesimpulan): tombol tidak memiliki aksi, tombol dinonaktifkan oleh kondisi yang salah, tautan atau rute chat Mitra tidak sesuai, atau **backend hanya mendukung Customer yang memulai percakapan** sehingga Mitra tidak punya cara membuka percakapan dari sebuah order.
- **Perbaiki agar Mitra dapat membuka ruang chat dengan Customer dari order tersebut**:
  - Bila percakapan Customer–Mitra **sudah ada**, buka percakapan itu.
  - Bila **belum ada**, buat percakapan secara otomatis lalu buka, memakai fitur chat realtime yang sudah ada (jangan membuat sistem chat baru dan jangan menduplikasi percakapan untuk pasangan yang sama).
- **Otorisasi:** Mitra hanya boleh membuka chat dengan Customer **yang memiliki order dengannya**. Customer hanya dengan Mitra pada ordernya. Pengguna lain tetap ditolak.
- Terapkan di **semua tempat tombol chat muncul pada sisi Mitra** (kartu di daftar riwayat dan halaman detail order), semua tab, bukan hanya satu. **Periksa juga tombol chat di sisi Customer** dan pastikan keduanya berfungsi sama.
- **Privasi tidak boleh berubah:** pembukaan chat tidak membuka email atau nomor telepon Customer, dan tidak membocorkan alamat lengkap sebelum aturan yang sudah ada mengizinkan.
- Setelah chat terbuka, nama dan foto lawan bicara pada top bar harus benar, dan fitur chat lain (realtime, foto, badge belum dibaca) tetap berfungsi seperti sebelumnya.

### Hasil yang Diharapkan
Dari riwayat pesanan, Mitra mengeklik tombol chat dan langsung masuk ke ruang chat dengan Customer yang benar, di semua tab dan status yang menampilkan tombol itu.

---

## 8. Perbaikan 6 — Penarikan Saldo Mitra

### Masalah
Mitra belum dapat menarik saldo. Fitur pencairan sebelumnya sengaja belum dibangun, dan kini perlu dibuat.

### 8.1 Antarmuka Penarikan
- Pada halaman **Saldo Mitra**, tombol **"Tarik Saldo" selalu tampil**.
- Tombol **nonaktif** bila belum bisa dipakai, **disertai keterangan jelas di dekat tombol**:
  - Saldo yang dapat ditarik **di bawah batas minimum**: tampilkan **besar batas minimum penarikan** dan saldo yang dapat ditarik saat ini, misalnya "Minimal penarikan Rp X. Saldo yang dapat ditarik Rp Y."
  - Ada **tagihan komisi tunai** yang membuat saldo tidak positif: jelaskan alasannya.
  - Ada **penarikan yang sedang diproses** (bila diterapkan aturan satu penarikan aktif): jelaskan.
- Bila syarat terpenuhi, tombol **aktif** dan membuka formulir penarikan (dialog atau halaman) dengan:
  - **Rekening tujuan** (bank atau e-wallet): pilih yang tersimpan atau tambah baru (bank, nomor rekening, nama pemilik rekening).
  - **Nominal penarikan** (dengan opsi "tarik semua"), tampilkan saldo tersedia, batas minimum, dan **biaya** bila ada.
  - **Ringkasan** sebelum konfirmasi.
  - **Konfirmasi dengan password** akun Mitra sebelum penarikan diproses.
  - Tombol konfirmasi tetap terlihat tanpa menggulir (lihat perbaikan 3).
- **Batas minimum penarikan** adalah **pengaturan yang dapat dikonfigurasi** (bukan angka tertanam di banyak tempat). Tetapkan nilai awal yang wajar, **tidak lebih rendah dari batas minimum pengiriman dana Xendit untuk channel yang didukung**, dan jelaskan pilihannya di laporan. Nilai yang sama dipakai di tampilan dan di backend.
- Tampilkan **riwayat penarikan** (tanggal, nominal, rekening tujuan yang disamarkan, status, dan alasan bila gagal) pada halaman saldo, dan masukkan penarikan sebagai entri di daftar mutasi.
- Tampilan sesuai `STYLE.md`, responsif, dengan state loading, kosong, dan error yang rapi.

### 8.2 Rekening Tujuan
- Mitra dapat **menyimpan satu atau lebih rekening tujuan**. Gunakan **daftar bank dan e-wallet yang didukung** oleh layanan pengiriman dana Xendit (rujuk dokumentasi resmi, jangan menebak kode).
- Nomor rekening **divalidasi formatnya** dan **ditampilkan disamarkan** (hanya beberapa digit terakhir) setelah disimpan. Data ini sensitif dan **tidak boleh bocor** ke pengguna lain, log, atau respons yang tidak perlu.
- Mitra menyatakan bahwa rekening adalah **atas namanya sendiri**. Bandingkan nama pemilik rekening dengan **nama sesuai KTP** (abaikan perbedaan huruf besar kecil dan spasi). Bila tidak cocok, **tampilkan peringatan dan tandai rekening/penarikan itu untuk peninjauan admin** pada tahap berikutnya (jangan memblokir total, karena penulisan nama bank sering berbeda). Jelaskan keputusannya di laporan.
- **Menambah atau mengubah rekening wajib konfirmasi password.**

### 8.3 Logika Backend
- **Saldo tetap bersumber dari buku besar (ledger)** yang tidak bisa diubah. Saat penarikan diajukan, **buat entri debit penahanan dana** sehingga saldo yang dapat ditarik langsung berkurang dan tidak bisa ditarik dua kali. Bila penarikan **gagal atau dibatalkan**, **kembalikan dana dengan entri kredit pembalik**. Jangan menimpa angka saldo secara langsung.
- Hanya **Mitra berstatus disetujui** yang dapat menarik saldo. Nominal penarikan tidak boleh melebihi saldo yang dapat ditarik, tidak boleh di bawah batas minimum, dan tidak boleh dilakukan bila saldo tidak positif akibat tagihan komisi tunai.
- Gunakan **transaksi database dan penguncian baris** agar permintaan penarikan bersamaan tidak menembus saldo. Aksi **idempoten** terhadap klik ganda (**kunci idempotensi** per permintaan), dan **rate limiting** pada pengajuan penarikan.
- **Proses pengiriman dana lewat Xendit** menggunakan **fitur pengiriman dana (payout) resmi Xendit di mode Test**, dengan **reference id dan kunci idempotensi unik per penarikan**. **Rujuk dokumentasi resmi Xendit terbaru** untuk endpoint, kode channel, dan bentuk datanya.
- Simpan **tabel penarikan**: Mitra, nominal, biaya, salinan data rekening (disamarkan atau terenkripsi sesuai kebutuhan), status (diajukan, diproses, berhasil, gagal), id pengiriman dana Xendit, alasan kegagalan, dan penanda waktu.
- **Status akhir ditentukan oleh webhook** Xendit untuk pengiriman dana (atau pengecekan status ke Xendit), bukan oleh respons pembuatan semata. **Webhook memakai verifikasi token callback yang sama, idempoten, dan memvalidasi nominal dan referensi**, sama seperti webhook pembayaran yang sudah ada. Tambahkan jenis notifikasi baru pada route webhook yang ada atau route khusus, tanpa merusak penanganan webhook pembayaran dan pengembalian dana.
- **Penanganan gagal:** bila Xendit menolak atau gagal (misalnya saldo Xendit tidak cukup, rekening tidak valid, **izin kunci API tidak mencukupi**, atau layanan tidak dapat dihubungi), penarikan ditandai **gagal dengan alasan yang aman ditampilkan**, **dana dikembalikan ke saldo Mitra** lewat entri pembalik, dan **aplikasi tidak error**. Customer atau Mitra tidak boleh melihat detail teknis atau secret.
- **Jangan memblokir fitur bila kunci belum berizin.** Kemungkinan besar **kunci API yang ada belum memiliki izin pengiriman dana**. Bangun fitur sepenuhnya, uji semua yang bisa diuji, tangani kegagalan izin dengan pesan yang jelas, dan **jelaskan dengan terang di `XENDIT.md` dan `REPORT.md`** langkah yang harus dilakukan pemilik project agar penarikan dapat diuji end-to-end.
- Kirim **notifikasi realtime** ke Mitra saat penarikan diproses, berhasil, atau gagal, tanpa memuat data sensitif.
- **Jangan mengubah** logika perhitungan saldo dari order selesai yang sudah ada selain menambah dukungan penarikan.

### 8.4 Hasil yang Diharapkan
Mitra dengan saldo cukup dapat menarik saldo ke rekening tujuan. Mitra dengan saldo kurang tetap melihat tombol Tarik Saldo dalam keadaan nonaktif lengkap dengan keterangan batas minimum. Saldo, riwayat penarikan, dan buku besar selalu konsisten, termasuk saat penarikan gagal.

---

## 9. Pembaruan `REPORT.md` dan `XENDIT.md`

### 9.1 `REPORT.md` (Tambahkan Bagian Baru, Jangan Hapus Isi Lama)
Tambahkan bagian **"Perbaikan Order, Chat Order, dan Penarikan Saldo"** yang berisi:
1. Ringkasan dan status akhir untuk **setiap dari enam poin** (selesai, sebagian, atau belum).
2. **Akar masalah** yang ditemukan pada setiap poin, di bagian mana (backend dan atau frontend), dan mengapa terjadi.
3. **Daftar perubahan lengkap**, dipisahkan antara yang **dibuat baru** dan yang **diubah** (migrasi, model, controller, request, resource, route, job dan tugas terjadwal, seeder, komponen dan halaman frontend, konfigurasi). Untuk tiap item: nama file, status (baru atau diubah), penjelasan fungsi, alasan, dan apa yang berubah.
4. Penjelasan aturan baru: tanpa batas pesanan aktif, alur ubah tunai ke DP (status, aturan, dampak keuangan), dan aturan penarikan saldo (batas minimum, penahanan dana, pembalikan saat gagal).
5. **Penanganan data lama** (misalnya order dengan DP 0 atau nilai pengaturan yang dihapus).
6. Hasil pengujian setiap skenario bagian 11, termasuk **hasil uji penarikan** dan bagian yang **tidak dapat diuji** (misalnya karena izin kunci) beserta alasannya.
7. **Bukti bahwa fitur lain tidak terganggu** (hasil uji regresi).
8. Keterbatasan, masalah yang diketahui, dan saran tahap berikutnya (misalnya panel admin untuk meninjau rekening yang ditandai).
9. Rujukan ke `XENDIT.md`.

Aturan penulisan: jujur dan sesuai kondisi kode, jangan menyatakan selesai bila belum diuji, dan **jangan menyertakan rahasia atau data pribadi asli**.

### 9.2 `XENDIT.md` (Tambahkan atau Perbarui Bagian, Jangan Hapus Isi Lama)
Tambahkan panduan untuk pemilik project mengenai hal baru di dashboard Xendit:
- **Izin kunci API untuk pengiriman dana (payout):** izin yang dibutuhkan agar penarikan berfungsi. Jelaskan bahwa perubahan izin mungkin mengharuskan **membuat kunci baru**, bagaimana menggantinya di `.env` tanpa membuka rahasia, dan bahwa kunci lama sebaiknya dicabut.
- **Webhook pengiriman dana:** jenis notifikasi yang harus diaktifkan, **URL lengkap** yang harus diisi, dan cara memastikan token verifikasi yang sama dipakai.
- **Saldo Test dan cara menguji penarikan** di mode Test, termasuk cara menambah saldo Test bila diperlukan, batas minimum pengiriman dana per channel, dan bank atau e-wallet yang bisa dipakai untuk uji.
- **Pembayaran DP dari perubahan metode:** konfirmasi bahwa webhook pembayaran yang sudah ada mencakup alur ini, dan hal yang perlu dicek bila status tidak berubah setelah bayar.
- Pemecahan masalah umum untuk penarikan (izin kurang, saldo Xendit tidak cukup, rekening tidak valid, webhook tidak sampai).
- Tandai bagian yang **perlu dicek ulang ke dokumentasi resmi Xendit terbaru**.
- **Jangan menuliskan nilai secret key atau token.**

---

## 10. Data Dummy (Seeder)

Perbarui seeder seperlunya agar perbaikan bisa diuji tanpa input manual, **tanpa merusak data yang sudah ada**:
- Customer dummy dengan **beberapa pesanan aktif sekaligus** (untuk menguji tidak ada batas).
- **Order tunai pada status yang boleh diubah ke DP** (menunggu konfirmasi, dalam perjalanan, sedang diproses), beserta satu order yang sudah punya invoice DP terbuka.
- Order dengan nominal DP yang benar pada berbagai satuan dan durasi.
- Mitra dummy dengan **saldo di atas dan di bawah batas minimum penarikan**, serta satu dengan **tagihan komisi tunai**, **rekening tujuan tersimpan**, dan **riwayat penarikan** dengan status berbeda (diproses, berhasil, gagal). Data dummy tidak memanggil Xendit sungguhan (gunakan id yang jelas bertanda dummy).
- Order dengan percakapan chat yang sudah ada dan yang belum ada, untuk menguji tombol chat Mitra.
- Seeder berjalan berulang tanpa error. Semua data **rekaan**. Catat akun uji di laporan.

---

## 11. Panduan Pengujian

Uji minimal skenario berikut (mode Test Xendit), dan **uji ulang fitur di sekitarnya**:

**Poin 1: Tanpa batas pesanan aktif**
- Customer dengan banyak pesanan aktif (lebih dari 3) dapat membuat pesanan baru tunai dan Xendit tanpa pesan penolakan.
- Klik ganda pada tombol pesan tetap menghasilkan satu order.

**Poin 2: DP**
- Uji satuan menit, jam, dan hari dengan berbagai durasi: tombol, ringkasan, data order, dan nominal invoice Xendit semuanya menunjukkan DP 40% yang sama dan benar. DP + sisa = total.
- Mengubah durasi, satuan, atau metode memperbarui label tombol seketika.
- Order dengan total tidak valid atau DP di bawah batas minimum ditangani dengan pesan jelas dan tidak membuat invoice bernilai 0.
- Order lama dengan DP 0 ditangani sesuai aturan, dan order yang sudah dibayar atau selesai tidak berubah.

**Poin 3: Tombol tetap terlihat**
- Di berbagai ukuran layar (ponsel kecil, ponsel besar, tablet, desktop), tombol, ringkasan, dan checkbox syarat selalu terlihat tanpa menggulir, tidak menutupi konten terakhir, dan tidak bertumpuk dengan navigasi bawah.
- Validasi gagal menggulir ke kolom yang bermasalah. Perilaku pesan dan pembayaran tetap benar.

**Poin 4: Tunai ke DP**
- Aksi hanya muncul pada order tunai yang masih aktif, dan backend menolak pada order final atau yang sudah DP.
- Bayar DP lewat Xendit Test: status order utama tidak berubah selama menunggu, lalu metode menjadi DP setelah webhook. Invoice kedaluwarsa atau tidak dibayar membuat order tetap tunai.
- Klik ganda tidak membuat invoice ganda. Invoice terbuka dilanjutkan, bukan dibuat ulang.
- Order diselesaikan atau dibatalkan saat invoice terbuka: invoice ditutup, dan pembayaran yang telanjur masuk dikembalikan otomatis.
- Setelah beralih ke DP: penolakan atau pembatalan Mitra mengembalikan DP, penyelesaian mengkredit saldo Mitra sebesar DP dikurangi komisi tanpa komisi ganda, dan layar konfirmasi Mitra menampilkan jumlah tunai yang benar (60%).
- Mitra menerima notifikasi realtime. Riwayat perubahan metode tercatat.

**Poin 5: Chat Mitra**
- Dari riwayat pesanan (semua tab dan detail), tombol chat dapat diklik dan membuka ruang chat dengan Customer yang benar, baik percakapan sudah ada maupun belum (tanpa duplikasi).
- Mitra tidak bisa membuka chat dengan Customer yang tidak punya order dengannya. Tombol chat Customer tetap berfungsi. Email dan telepon Customer tidak terlihat.

**Poin 6: Penarikan saldo**
- Tombol Tarik Saldo selalu tampil. Saldo di bawah minimum: tombol nonaktif dengan keterangan batas minimum dan saldo saat ini. Saldo bertanda tagihan komisi dan penarikan yang sedang berjalan: keterangan sesuai.
- Saldo cukup: tambah rekening (konfirmasi password), ajukan penarikan, dana langsung ditahan, status berubah lewat webhook, dan riwayat serta mutasi akurat.
- Penarikan melebihi saldo, di bawah minimum, atau klik ganda ditolak atau tidak menggandakan. Permintaan bersamaan tidak menembus saldo.
- Penarikan gagal (termasuk karena izin kunci atau saldo Xendit): status gagal, dana kembali ke saldo, aplikasi tidak error, pesan aman.
- Webhook pengiriman dana dengan token salah ditolak dan webhook ganda tidak menggandakan efek.
- Rekening tidak tampil lengkap ke pihak lain dan tidak muncul di log.

**Regresi dan umum**
- Katalog, pencarian, chat (teks dan foto), register, profil, pembayaran DP awal, pembatalan dan pengembalian dana, penolakan Mitra, penyelesaian dengan foto, dan saldo dari order selesai **tetap berfungsi seperti sebelumnya**.
- Tampilan responsif dengan state loading, kosong, dan error yang rapi.
- Tidak ada error di console browser, log Laravel, maupun respons API, dan secret tidak muncul di log.

---

## 12. Checklist Penerimaan (Harus Lolos Semua)

- [ ] Semua file instruksi (`STYLE.md`, `STRUCTURE.md`, `.agents/`, `REPORT.md`, `XENDIT.md`, dll.) dan kode yang ada sudah dibaca dan diikuti.
- [ ] Akar masalah setiap poin sudah diidentifikasi di backend dan frontend, dicatat, dan diperbaiki dengan perubahan seminimal mungkin.
- [ ] **Poin 1:** batas pesanan aktif dihapus di backend dan frontend (termasuk pengaturan dan teks terkait), dan pencegahan klik ganda tetap ada.
- [ ] **Poin 2:** DP tampil dan tertagih benar (40%) di tombol, ringkasan, data order, dan invoice Xendit. DP + sisa = total. Tidak ada invoice bernilai 0. Data lama ditangani.
- [ ] **Poin 3:** tombol (beserta ringkasan dan checkbox syarat) tetap terlihat tanpa menggulir di mobile dan desktop, tanpa menutupi konten atau bertumpuk dengan navigasi.
- [ ] **Poin 4:** order tunai aktif dapat diubah menjadi DP dari riwayat, satu arah, dengan status order utama tidak terganggu, hanya berubah setelah pembayaran terkonfirmasi, aman dari klik ganda dan kondisi balapan, dan keuangan serta tampilan Mitra konsisten.
- [ ] **Poin 5:** tombol chat Mitra di riwayat berfungsi di semua tempat dan tab, membuka atau membuat percakapan yang benar, dengan otorisasi dan privasi terjaga.
- [ ] **Poin 6:** tombol Tarik Saldo selalu tampil, nonaktif dengan keterangan batas minimum bila belum memenuhi, dan penarikan berfungsi dengan penahanan dana, webhook aman, pembalikan saat gagal, rekening tersimpan dengan aman, dan konfirmasi password.
- [ ] Kegagalan karena izin kunci atau layanan luar ditangani tanpa error dan dijelaskan di `XENDIT.md` dan `REPORT.md`.
- [ ] Seeder berjalan tanpa error, data konsisten, dan data lama tidak rusak.
- [ ] **Fitur lain tidak terganggu** (hasil uji regresi tercatat).
- [ ] Tidak ada error di console browser, log Laravel, maupun respons API.
- [ ] **`REPORT.md` dan `XENDIT.md` sudah diperbarui** sesuai bagian 9, tanpa menghapus isi lama dan tanpa rahasia.