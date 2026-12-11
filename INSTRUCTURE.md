# INSTRUCTURE.md — Penyempurnaan Alur Order, Kompensasi "Customer Tidak Ada di Lokasi", dan Saldo Mitra QIW

Dokumen ini adalah instruksi untuk AI Agent agar **menyempurnakan fitur order yang sudah ada** pada platform jasa harian on-demand **QIW**. Fitur order, pembayaran Xendit, riwayat pesanan, chat, dan saldo Mitra **sudah dibangun dan berjalan**. Pekerjaan kali ini mencakup **tujuh poin** di bagian 2, di sisi **backend dan frontend**, dan hasil akhirnya dilaporkan di `REPORT.md`.

> **Fokus hanya pada tujuh poin ini dan jangan mengganggu fitur lain.** Jangan merombak, merapikan, atau mengubah bagian yang tidak terkait.

---

## 0. Aturan Wajib Sebelum Mulai Coding

1. **Baca dulu seluruh file instruksi dan lampiran yang disertakan** di perintah ini, di antaranya `STYLE.md`, `STRUCTURE.md`, folder `.agents/`, `REPORT.md` dan `XENDIT.md` dari tahap sebelumnya, serta file instruksi lain yang ada.
2. **Pelajari kode yang sudah ada secara langsung** (backend dan frontend) untuk order, mesin status, pembayaran, riwayat pesanan, chat, profil, dan saldo Mitra. Pahami cara kerjanya sekarang sebelum mengubah apa pun. Ikuti konvensi yang ada.
3. **Seluruh tampilan wajib mengikuti `STYLE.md`.**
4. Ikuti skill AI dan aturan di `.agents/`.
5. **Fitur harus berjalan lancar tanpa error sedikit pun** (console browser, log Laravel, respons API, migrasi, seeder). Fitur ini menyangkut uang, jadi ketelitian lebih penting daripada kecepatan.
6. **Aturan bisnis lama yang tidak disebut di dokumen ini tetap berlaku**: DP 40% untuk metode Xendit dan tunai tanpa DP, nominal bilangan bulat Rupiah, perhitungan di backend, mesin status order, webhook Xendit yang aman dan idempoten, pengembalian dana otomatis, buku besar saldo yang tidak bisa diubah, penyimpanan berkas privat, kerahasiaan secret key, serta privasi data (email dan telepon tidak tampil ke pihak lawan, alamat lengkap baru terbuka ke Mitra setelah menerima).
7. **Gunakan zona waktu Asia/Jakarta (WIB)** secara konsisten untuk semua waktu yang tampil kepada pengguna.
8. **Setelah selesai, buat atau perbarui `REPORT.md`** sesuai bagian 11 (tambahkan bagian baru, jangan hapus isi lama). Perbarui `XENDIT.md` bila relevan (bagian 11.2).
9. **Tidak ada instruksi Git pada tahap ini.** Jangan melakukan push atau merge kecuali diminta secara terpisah.

---

## 1. Cara Kerja yang Diminta

Untuk **setiap poin** di bagian 2:
1. **Pahami perilaku saat ini** di backend dan frontend sebelum mengubah apa pun.
2. **Identifikasi akar masalah** pada poin yang berupa perbaikan (poin 1, 4, dan 5), dan catat temuannya.
3. **Perbaiki sumbernya** dengan perubahan sekecil dan seterarah mungkin. Untuk fitur baru (poin 3, 6, dan 7), bangun dengan menggunakan komponen dan pola yang sudah ada.
4. **Uji poin tersebut dan uji ulang fitur di sekitarnya** (regresi) sebelum lanjut.
5. Bila suatu perubahan menyentuh fitur lain, batasi dampaknya dan jelaskan di laporan.

---

## 2. Daftar Pekerjaan

| No | Pekerjaan | Sisi |
|---|---|---|
| 1 | Nonaktifkan sementara pembatasan layanan (contoh: "Kamu sudah membatalkan 7 pesanan hari ini. Coba lagi besok."), karena masih masa development. | Backend + Frontend |
| 2 | Hapus bagian tambah alamat di halaman order. Alamat diambil dari profil Customer (1 akun = 1 alamat), dengan pratinjau alamat tetap tampil. | Backend + Frontend |
| 3 | Kompensasi bila **Customer tidak ada di lokasi** saat Mitra sudah tiba, lengkap dengan logika validasi yang jujur dan UI/UX yang informatif di sisi Customer dan Mitra. | Backend + Frontend |
| 4 | Perjelas alur setelah **DP dibayar**: tidak ada lagi tombol "Lanjutkan Pembayaran DP", metode terkunci, sisa dibayar saat pekerjaan selesai. | Backend + Frontend |
| 5 | Penegasan aturan: hanya order yang awalnya **tunai** yang boleh diubah ke **DP**. | Backend + Frontend |
| 6 | Halaman saldo Mitra: riwayat dana masuk dan keluar yang rinci, dipisah per halaman, dengan tombol detail. | Backend + Frontend |
| 7 | **Waktu perjalanan dummy**: informasi perkiraan kapan Mitra tiba, di halaman order dan di tahap dalam perjalanan. | Backend + Frontend |

---

## 3. Poin 1 — Nonaktifkan Sementara Pembatasan Layanan

### Yang Harus Dilakukan
- **Nonaktifkan pembatasan bisnis** yang membatasi pesanan pengguna, terutama **batas jumlah pembatalan per hari** (pesan "Kamu sudah membatalkan 7 pesanan hari ini. Coba lagi besok."). Telusuri **semua tempat** yang menghitung dan menampilkan pembatasan serupa di backend dan frontend, termasuk pengecekan, pesan, penonaktifan tombol, dan teks di halaman syarat dan ketentuan.
- **Jangan menghapus kodenya secara permanen.** Karena ini hanya untuk masa development, buat **satu saklar konfigurasi** (misalnya "pembatasan bisnis aktif") yang **bernilai nonaktif secara bawaan**, dan semua pembatasan bisnis tunduk pada saklar itu. Sehingga pembatasan dapat **diaktifkan kembali** tanpa menulis ulang kode. Dokumentasikan nama saklar dan cara mengaktifkannya di laporan.
- **Yang tidak boleh dinonaktifkan:** pembatasan keamanan teknis seperti *rate limiting* pada login, unggah berkas, webhook, dan endpoint sensitif, pencegahan klik ganda, serta validasi lain. Hanya **pembatasan bisnis terhadap jumlah pesanan atau pembatalan** yang dimatikan.
- Bila pembatasan ini ikut tampil pada seeder, data uji, atau teks bantuan, selaraskan.

### Hasil yang Diharapkan
Customer dapat memesan dan membatalkan berkali-kali tanpa pesan pembatasan, dan pembatasan dapat dihidupkan lagi lewat satu konfigurasi.

---

## 4. Poin 2 — Alamat Order Diambil dari Profil Customer

### Aturan
Aplikasi menerapkan **1 akun = 1 alamat** (mencegah spam). Karena itu halaman order **tidak lagi menyediakan** pengisian atau penambahan alamat baru.

### Yang Harus Dilakukan
- **Hapus bagian (container) tambah/isi alamat** di halaman order, termasuk pemilih wilayah bertingkat, kolom alamat detail, dan pemilih titik di peta yang khusus untuk order. Bersihkan komponen dan logika yang tidak terpakai lagi **pada alur order saja** (komponen global yang masih dipakai tempat lain seperti profil dan register **tidak boleh dihapus**).
- **Tetap tampilkan pratinjau alamat** di halaman order, berasal dari profil: nama wilayah lengkap, alamat detail, patokan, serta pratinjau titik lokasi (peta mini atau tampilan koordinat yang jelas). Sertakan tautan **"Ubah alamat di Profil"** yang membawa Customer ke halaman profil.
- **Kolom "catatan untuk Mitra" tetap ada** (itu bukan alamat).
- **Backend wajib mengambil alamat dari profil Customer di server**, dan **mengabaikan** kolom alamat apa pun yang dikirim dari frontend pada pembuatan order. Alamat dan koordinat disalin sebagai **salinan (snapshot)** ke order, sehingga perubahan alamat profil di kemudian hari **tidak mengubah order yang sudah ada**.
- **Alamat profil tidak lengkap:** bila alamat atau titik lokasi di profil belum lengkap, jangan izinkan memesan. Tampilkan pesan yang jelas dengan tombol menuju profil. Periksa bahwa **profil Customer sudah memiliki cara menetapkan titik lokasi (koordinat)** yang dipakai tombol Maps dan perkiraan waktu tiba. Bila belum ada, **tambahkan penetapan titik lokasi pada bagian alamat di profil Customer** (geolokasi peramban sebagai titik awal yang bisa digeser), dengan perubahan sekecil mungkin.
- **Disarankan:** karena Mitra bisa sedang menuju alamat order, **cegah pengubahan alamat profil Customer selama ada order aktif** (belum selesai, dibatalkan, atau ditolak), dengan penjelasan yang jelas. Tentukan dan jelaskan keputusannya di laporan.
- Pastikan data dummy Customer memiliki alamat dan titik lokasi yang lengkap.

### Hasil yang Diharapkan
Halaman order hanya menampilkan pratinjau alamat dari profil, tidak ada formulir tambah alamat, dan backend selalu memakai alamat profil.

---

## 5. Poin 3 — Kompensasi Bila Customer Tidak Ada di Lokasi

### 5.1 Latar Belakang dan Tujuan
Customer **tidak dapat membatalkan setelah Mitra menerima order**. Konsekuensinya, bila Mitra sudah menempuh perjalanan lalu Customer tidak ada di lokasi, Mitra rugi ongkos dan waktu. Fitur ini memberi **kompensasi yang adil kepada Mitra**, sekaligus **melindungi Customer dari klaim palsu**.

Dua pihak bisa saja tidak jujur: Customer yang menghilang, dan Mitra yang mengaku sudah tiba padahal belum atau tidak benar-benar menunggu. Karena itu rancangannya **berlapis**: bukti lokasi, jejak komunikasi, waktu tunggu, kesempatan membantah, dan pencatatan untuk peninjauan. Sistem **tidak bisa menjamin 100% kejujuran** (misalnya lokasi GPS bisa dipalsukan), tetapi berlapisnya bukti membuat kecurangan sulit dan terdeteksi. Akui keterbatasan ini di laporan.

### 5.2 Alur Baru: Tahap "Mitra Sudah Tiba"
Ubah alur dari dalam perjalanan ke sedang diproses menjadi dua langkah:

1. **Dalam perjalanan** → Mitra menekan **"Saya Sudah Tiba"** → status baru **Mitra tiba di lokasi (menunggu Customer)**.
2. Dari status tiba di lokasi:
   - Mitra bertemu Customer dan menekan **"Mulai Pekerjaan"** → **sedang diproses** (alur lama berlanjut).
   - Atau Customer tidak ada → **klaim "Customer tidak ada di lokasi"** (bagian 5.4) → pembatalan dengan kompensasi.
   - Atau tidak ada tindakan sama sekali dalam batas waktu yang ditetapkan → **kedaluwarsa tanpa klaim** (bagian 5.7).

Status baru ini tampil di tab **"Dalam perjalanan"** pada riwayat Customer dan Mitra dengan label yang jelas ("Mitra sudah tiba"). Perbarui mesin status, tabel transisi, dan penguncian baris sesuai pola yang ada.

### 5.3 Saat Mitra Menekan "Saya Sudah Tiba"
- **Wajib berada di sekitar lokasi:** ambil koordinat perangkat Mitra (beserta nilai akurasi dari geolokasi peramban) dan hitung jaraknya ke titik lokasi order. Aksi hanya berhasil bila Mitra berada **dalam radius yang dapat dikonfigurasi** (nilai awal wajar, misalnya sekitar 200 meter, dengan memperhitungkan akurasi). Bila di luar radius atau lokasi tidak tersedia, tampilkan penjelasan yang jelas dan jangan lanjut.
- Catat **waktu tiba, koordinat, jarak, dan akurasi** pada order.
- **Mulai hitung mundur waktu tunggu** (nilai dapat dikonfigurasi, nilai awal misalnya 15 menit, dan sediakan nilai kecil untuk pengujian). Untuk order **terjadwal**, hitungan baru dimulai pada **waktu mulai yang dijadwalkan atau saat tiba, mana yang lebih akhir**.
- **Kirim notifikasi realtime ke Customer** (dan notifikasi di aplikasi) bahwa Mitra sudah tiba, dengan tautan ke detail order.

### 5.4 Klaim "Customer Tidak Ada di Lokasi" oleh Mitra
Tombol klaim **hanya aktif bila semua syarat bukti terpenuhi**, dan Mitra dapat melihat daftar periksa progresnya:

1. **Waktu tunggu penuh sudah habis** (termasuk perpanjangan, bagian 5.6).
2. **Mitra masih berada dalam radius lokasi saat klaim diajukan** (koordinat diambil ulang saat klaim dan dibandingkan dengan titik order).
3. **Jejak komunikasi yang nyata:** Mitra telah **mengirim pesan lewat chat dalam aplikasi** dan menekan **"Hubungi Customer" (pemberitahuan mendesak)** minimal sejumlah kali dengan jeda (nilai dapat dikonfigurasi, misalnya dua kali). Sistem mencatat semua ini di server beserta waktunya, bukan hanya pengakuan Mitra. Sediakan tombol "Hubungi Customer" yang mengirim notifikasi realtime tegas ke Customer.
4. **Customer tidak merespons selama waktu tunggu**: sistem memeriksa catatan aktivitas Customer (membuka order, membalas chat, menekan "Saya sudah di lokasi"). **Bila Customer sempat merespons atau menyatakan sudah di lokasi, klaim tidak dapat diajukan** (Mitra diarahkan menunggu dan memulai pekerjaan).
5. **Bukti foto langsung:** Mitra mengambil **minimal 2 foto lewat kamera langsung** yang menunjukkan **kondisi lokasi** (misalnya tampak depan bangunan atau pagar, dan lingkungan sekitar), **tanpa memotret orang**. Aturan penyimpanan sama dengan foto bukti lain (maksimal 2 MB per foto, tipe file diperiksa dari isinya, diubah ke WebP, nama acak, **penyimpanan privat**, hanya dapat diakses pihak berwenang), beserta waktu dan koordinat pengambilan.
6. **Pernyataan kejujuran:** Mitra mencentang bahwa ia menyatakan dengan sebenarnya telah tiba, menunggu, dan menghubungi Customer, **disertai peringatan** bahwa klaim palsu dapat dikenai sanksi sesuai syarat dan ketentuan. Pernyataan ini disimpan.

**Setelah klaim diajukan:**
- Status menjadi **klaim diajukan (menunggu tanggapan Customer)**. **Customer diberi kesempatan membantah** dalam **jendela bantahan** (dapat dikonfigurasi, misalnya 15 sampai 30 menit), dengan notifikasi realtime yang menampilkan ringkasan bukti (waktu tiba, jarak, jumlah upaya hubung, dan foto lokasi).
- **Bila Customer tidak membantah dalam jendela bantahan:** klaim **otomatis disetujui**, order menjadi **dibatalkan karena Customer tidak ada di lokasi**, dan penyelesaian keuangan berjalan (bagian 5.5).
- **Bila Customer membantah** ("Saya ada di lokasi", dengan alasan tertulis dan opsi foto langsung): order ditandai **dalam sengketa dan perlu peninjauan admin**. **Dana DP tetap ditahan** dan tidak dikembalikan atau dicairkan sampai ada keputusan. Panel admin belum ada, jadi **siapkan struktur data** (status sengketa, bukti kedua pihak, keputusan, peninjau, waktu) dan catat sebagai keterbatasan tahap ini di laporan.
- **Penghitungan penyalahgunaan:** catat jumlah klaim Mitra dan jumlah bantahan yang terjadi, serta jumlah kejadian "tidak ada di lokasi" oleh Customer, untuk dasar sanksi di tahap berikutnya. Tampilkan peringatan di antarmuka bahwa pola klaim berulang akan ditinjau.

### 5.5 Penyelesaian Keuangan
- **Order DP (Xendit):**
  - **Kompensasi Mitra = persentase tertentu dari DP** (dapat dikonfigurasi, nilai awal misalnya 50% dari DP, tidak melebihi DP). Kompensasi **dikreditkan ke saldo Mitra melalui buku besar** (jenis entri tersendiri, misalnya "kompensasi Customer tidak ada di lokasi"). Tentukan perlakuan komisi platform atas kompensasi dan jelaskan di laporan.
  - **Sisa DP (DP dikurangi kompensasi) dikembalikan otomatis kepada Customer** lewat mekanisme pengembalian dana yang ada, dengan nominal parsial. Periksa dukungan **pengembalian dana parsial** pada channel pembayaran. Bila tidak didukung, gunakan mekanisme cadangan proses manual yang sudah ada dan tandai jelas.
  - Seluruh proses **idempoten**, tanpa kredit atau pengembalian ganda.
- **Order tunai:** tidak ada dana yang ditahan, jadi **tidak ada kompensasi otomatis**. Order dibatalkan, kejadian **dicatat sebagai pelanggaran Customer**, dan Mitra tidak mendapat kompensasi. Tampilkan informasi ini dengan jelas kepada kedua pihak, termasuk saran bagi Customer untuk memilih DP agar Mitra terjamin.
- Status akhir baru: **Dibatalkan, Customer tidak ada di lokasi**, tampil di tab Riwayat.

### 5.6 Kewajaran bagi Customer
- **Perpanjangan waktu satu kali:** Customer dapat menekan **"Saya butuh beberapa menit lagi"** satu kali selama waktu tunggu untuk menambah waktu (nilai tambahan dapat dikonfigurasi, misalnya 5 menit). Mitra diberi tahu realtime. Ini mencegah klaim terhadap Customer yang sebenarnya sedang menuju lokasi.
- **Tombol "Saya sudah di lokasi"** bagi Customer: menutup kemungkinan klaim dan memberi tahu Mitra. Disarankan memeriksa lokasi Customer sebagai pelengkap, tetapi **tidak boleh memblokir** bila lokasi tidak tersedia.
- **Pemberitahuan bertahap:** kirim pengingat realtime ke Customer pada pertengahan waktu tunggu dan saat sisa waktu kritis.
- **Informasi di muka:** tampilkan di halaman order, detail order, dan syarat dan ketentuan bahwa **bila Customer tidak ada di lokasi, sebagian DP menjadi kompensasi Mitra**, dengan persentase yang berlaku.
- **Perbarui syarat dan ketentuan**: tambahkan ketentuan tentang waktu tunggu, kompensasi, klaim palsu, dan bantahan. **Naikkan versi** syarat dan ketentuan sesuai mekanisme versi yang ada, dengan catatan bahwa isinya rancangan yang perlu ditinjau ahli hukum.

### 5.7 Kedaluwarsa Tanpa Klaim
Bila Mitra tiba tetapi **tidak ada tindakan** (tidak memulai pekerjaan dan tidak mengajukan klaim) dalam batas waktu maksimum setelah waktu tunggu (dapat dikonfigurasi), order **dibatalkan otomatis tanpa kompensasi** dan **DP dikembalikan penuh** kepada Customer, agar dana Customer tidak tertahan tanpa batas. Mitra dan Customer diberi tahu. Gunakan tugas terjadwal yang sudah ada.

### 5.8 UI/UX yang Informatif
**Sisi Customer** (detail order dan notifikasi):
- Spanduk menonjol saat Mitra tiba: "Mitra sudah tiba di lokasi. Mohon segera temui Mitra." dengan **hitung mundur** besar, penjelasan konsekuensi (kompensasi dan nominalnya bila berlaku), tombol **"Saya sudah di lokasi"**, **"Saya butuh beberapa menit lagi"** (sekali), dan **buka chat**.
- Setelah klaim diajukan: ringkasan **bukti yang diajukan Mitra** (waktu tiba, jarak, upaya menghubungi, foto lokasi), **jendela bantahan dengan hitung mundur**, dan tombol **"Saya ada di lokasi, bantah klaim"** dengan form alasan.
- Hasil akhir yang jelas: dibatalkan dengan kompensasi (rincian pembagian DP dan status pengembalian dana), kedaluwarsa tanpa klaim, atau dalam peninjauan.

**Sisi Mitra** (detail order):
- Setelah tiba: hitung mundur waktu tunggu, **daftar periksa progres bukti** (radius, pesan chat terkirim, pemberitahuan terkirim, foto lokasi, waktu habis) dengan penanda terpenuhi atau belum, tombol **"Hubungi Customer"**, tombol chat, dan tombol **"Mulai Pekerjaan"** bila Customer muncul.
- **Tombol klaim terkunci** sampai semua syarat terpenuhi, dengan keterangan syarat apa yang masih kurang.
- Penjelasan yang jelas tentang **nominal kompensasi**, apa yang terjadi setelah klaim (jendela bantahan), serta **peringatan keras tentang klaim palsu**.
- Status setelah klaim: menunggu bantahan, disetujui, atau dalam sengketa, beserta rincian kompensasi yang masuk ke saldo.

**Umum:**
- Gunakan **komponen global yang reusable** (hitung mundur, daftar periksa bukti, pengambil foto kamera, lencana status), sesuai `STYLE.md`, mobile-first, dengan state loading, kosong, dan error yang rapi.
- **Notifikasi realtime** untuk semua peristiwa: Mitra tiba, pengingat, panggilan Customer, perpanjangan waktu, klaim diajukan, bantahan, persetujuan otomatis, kedaluwarsa, dan kompensasi masuk. Payload tidak memuat data sensitif.

### 5.9 Struktur Data (Panduan)
Tambahkan secukupnya pada struktur yang ada: waktu dan koordinat tiba, batas waktu tunggu, perpanjangan, catatan upaya hubung (jenis, waktu), aktivitas Customer yang relevan, klaim (waktu, koordinat, pernyataan kejujuran, status), bukti foto klaim, bantahan, keputusan sengketa, kompensasi dan pembagian DP, penghitung penyalahgunaan, dan riwayat status. Semua **nilai ambang** (radius, waktu tunggu, jendela bantahan, persentase kompensasi, jumlah upaya hubung, batas kedaluwarsa) disimpan sebagai **pengaturan yang dapat dikonfigurasi**.

---

## 6. Poin 4 dan 5 — Kejelasan Alur DP dan Metode Pembayaran

### 6.1 Masalah
Setelah Customer **sudah membayar DP**, halaman masih terasa ambigu: **tombol "Lanjutkan Pembayaran DP" masih tampil** padahal DP sudah dibayar, dan belum jelas bahwa metode tidak dapat diubah atau dilunasi.

### 6.2 Aturan yang Harus Berlaku
- Setelah **DP dibayar**, order **terkunci pada metode DP**. **Customer tidak dapat mengubah metode pembayaran, tidak dapat melunasi lewat gateway, dan tidak ada lagi aksi pembayaran DP.** Sisa pembayaran (60%) **dibayar tunai kepada Mitra setelah pekerjaan selesai**.
- **Hanya order yang awalnya tunai yang boleh diubah ke DP.** Perubahan hanya satu arah, **tunai ke DP**, dan hanya pada order yang belum final, sesuai aturan yang sudah ada. Order yang awalnya DP **tidak dapat diubah** ke tunai.
- Setelah pembayaran DP berhasil, Customer **diarahkan ke halaman riwayat pesanan** (tab yang sesuai) dengan pesan sukses yang jelas.

### 6.3 Yang Harus Dilakukan
- **Akar masalah:** telusuri mengapa tombol "Lanjutkan Pembayaran DP" tetap tampil, misalnya kondisi tampilan yang hanya melihat status order dan bukan status pembayaran, data frontend yang usang setelah kembali dari halaman Xendit (webhook belum diproses saat halaman dimuat), atau backend yang tetap mengizinkan pembuatan atau pelanjutan invoice setelah DP dibayar.
- **Tampilan aksi harus diturunkan dari status yang dikembalikan backend**, bukan ditebak di frontend. Terapkan **matriks aksi** berikut (nama status mengikuti implementasi yang ada):

| Metode dan status pembayaran | Tombol/aksi yang tampil kepada Customer | Keterangan yang tampil |
|---|---|---|
| Tunai | **"Ubah ke Bayar DP"** (hanya bila order belum final) | Bayar tunai penuh di tempat setelah selesai. |
| Tunai, invoice DP terbuka (menunggu bayar) | **"Lanjutkan Pembayaran DP"** (hanya selama invoice masih berlaku) | Menunggu DP, order tetap tunai sampai terkonfirmasi. |
| Tunai, invoice DP kedaluwarsa atau gagal | **"Ubah ke Bayar DP"** lagi | Order tetap tunai. |
| DP, menunggu pembayaran awal (belum dibayar) | **"Lanjutkan Pembayaran DP"** (selama invoice berlaku) | Order belum diteruskan ke Mitra. |
| **DP, sudah dibayar** | **Tidak ada tombol pembayaran atau ubah metode** | Lencana "DP sudah dibayar", rincian DP, dan **sisa Rp X dibayar tunai ke Mitra setelah pekerjaan selesai**. |
| DP, sedang memverifikasi pembayaran | Tidak ada tombol; indikator "Memverifikasi pembayaran..." | Menunggu konfirmasi dari Xendit. |
| Order final (selesai, dibatalkan, ditolak, kedaluwarsa) | Tidak ada aksi pembayaran | Ringkasan akhir dan status pengembalian dana bila ada. |

- **Tangani jeda antara kembali dari Xendit dan webhook.** Setelah Customer kembali dari halaman pembayaran, tampilkan status **"Memverifikasi pembayaran..."** (dengan pembaruan otomatis lewat realtime atau polling ringan) sampai status final diterima, **jangan menampilkan tombol "Lanjutkan Pembayaran DP"** pada masa ini. Tetapkan batas waktu verifikasi dan penjelasan bila konfirmasi tertunda.
- **Backend wajib menolak** pembuatan, pelanjutan, atau pembayaran invoice baru bila DP sudah dibayar (atau order sudah bermetode DP terbayar), dengan pesan yang jelas, dan menolak perubahan metode dari DP ke tunai. Pastikan **idempoten** dan aman dari kondisi balapan, sehingga tidak mungkin terjadi pembayaran DP ganda. Bila pembayaran ganda terlanjur masuk, kembalikan otomatis.
- **Alihkan Customer ke riwayat pesanan** setelah pembayaran DP berhasil (periksa alamat pengalihan sukses yang dikirim saat membuat invoice dan halaman status yang dituju).
- Pastikan **layar Mitra** konsisten: jumlah tunai yang harus diterima mengikuti metode terbaru (60% bila DP sudah dibayar, 100% bila tunai).
- Jelaskan di halaman order dan detail order dengan bahasa yang tegas, misalnya: "Metode DP: bayar 40% sekarang, 60% dibayar tunai ke Mitra setelah pekerjaan selesai. Setelah DP dibayar, metode tidak dapat diubah."

### 6.4 Hasil yang Diharapkan
Tidak ada lagi tombol pembayaran yang membingungkan setelah DP dibayar, status pembayaran selalu jelas, dan hanya alur tunai ke DP yang diperbolehkan.

---

## 7. Poin 6 — Halaman Saldo Mitra: Riwayat Dana Masuk dan Keluar yang Rinci

### Yang Harus Dilakukan
Perluas halaman saldo Mitra menjadi beberapa halaman yang saling terhubung dan **berasal dari buku besar yang sudah ada**:

1. **Ringkasan saldo** (halaman utama): saldo saat ini, ringkasan total pemasukan dan pengeluaran pada periode tertentu, tombol tarik saldo bila fitur itu ada, dan **tautan ke halaman Dana Masuk dan Dana Keluar**.
2. **Halaman Dana Masuk:** daftar rinci semua dana yang masuk ke saldo, antara lain pemasukan bersih dari order DP selesai, kompensasi Customer tidak ada di lokasi, dan pengembalian ke saldo bila penarikan gagal. Setiap baris menampilkan tanggal dan waktu, jenis, kode order terkait, nominal, dan status.
3. **Halaman Dana Keluar:** daftar rinci semua dana yang keluar, antara lain penarikan saldo (bila fitur ada), komisi order tunai yang menjadi kewajiban, dan penyesuaian lain. Kolomnya sama.
4. **Tombol "Lihat Detail"** pada setiap baris, yang membuka **halaman atau panel detail transaksi**.

### Isi Halaman Detail Transaksi
- Jenis transaksi dan statusnya, waktu, dan nominal.
- **Kode order** dengan tautan ke detail order (bila terkait).
- **Rincian perhitungan**: total biaya order, metode pembayaran, DP yang diterima, komisi platform (persentase dan nominal), dan pemasukan bersih. Untuk kompensasi: pembagian DP (bagian Mitra dan yang dikembalikan kepada Customer). Untuk penarikan: rekening tujuan yang disamarkan, status, dan alasan bila gagal.
- **Saldo sebelum dan sesudah** transaksi (bila tersedia dari ledger).
- Referensi internal yang aman. **Jangan menampilkan data pribadi Customer** (email, telepon, alamat lengkap).

### Fitur Pendukung
- **Filter periode** (misalnya hari ini, 7 hari, bulan ini, rentang tanggal), **pencarian** berdasarkan kode order, **pagination**, dan urutan terbaru.
- Total pada halaman (misalnya total masuk dalam periode) harus **sama dengan** penjumlahan baris yang tampil dan dengan ledger.
- Data **hanya dibaca dari ledger** (entri tidak boleh diubah). Pastikan tiap peristiwa keuangan (termasuk jenis entri baru dari poin 3) tercermin dengan keterangan yang mudah dipahami.
- Tampilan sesuai `STYLE.md`, responsif, dengan state loading, kosong, dan error yang rapi. Tambahkan navigasi antarhalaman (misalnya tab Ringkasan, Dana Masuk, Dana Keluar).
- Otorisasi: Mitra hanya melihat transaksinya sendiri.

---

## 8. Poin 7 — Waktu Perjalanan Dummy dan Perkiraan Tiba

### Yang Harus Dilakukan
Tampilkan **informasi perkiraan kapan Mitra tiba** di tempat Customer, yang **informatif** di halaman order dan di tahap dalam perjalanan.

- **Dasar perhitungan:** gunakan rumus dummy yang sudah ada (jarak garis lurus antara titik Mitra dan titik Customer dari profil, dikali faktor jalan, dibagi kecepatan rata-rata asumsi), dengan tambahan **waktu persiapan** Mitra (dapat dikonfigurasi). Semua konstanta tersimpan sebagai **konfigurasi**. Label di antarmuka menegaskan bahwa ini **perkiraan**.
- **Di halaman order (sebelum memesan):** tampilkan **"Perkiraan Mitra tiba sekitar N menit setelah pesanan diterima"**, dan untuk pesanan **secepatnya hari ini**, tampilkan perkiraan jam tiba bila diterima sekarang (WIB). Untuk pesanan **terjadwal**, tampilkan **jam keberangkatan yang disarankan** agar Mitra tiba tepat waktu, dan peringatan bila jadwal terlalu dekat dengan estimasi perjalanan. Jelaskan di dekat nilainya bahwa estimasi dapat berubah.
- **Saat Mitra menerima order:** hitung dan **simpan jam perkiraan tiba (ETA)** pada order (waktu terima ditambah estimasi perjalanan).
- **Di detail order saat dalam perjalanan (Customer dan Mitra):** tampilkan **jam perkiraan tiba**, **hitung mundur** menuju ETA, dan **indikator kemajuan** perjalanan yang disimulasikan (dummy) dari waktu terima sampai ETA. Bila ETA terlewati tetapi Mitra belum tiba, tampilkan keterangan yang ramah ("Mitra sedikit terlambat") dan sarankan chat, **tanpa mengubah status secara otomatis**.
- **Catat keterlambatan** (selisih ETA dan waktu tiba sebenarnya) sebagai data untuk evaluasi tahap berikutnya.
- Bila koordinat Mitra tidak tersedia, tampilkan "perkiraan tidak tersedia" tanpa error.
- Perkiraan waktu perjalanan ini berhubungan dengan **tahap "Mitra sudah tiba" (poin 3)**: waktu tunggu dimulai saat Mitra benar-benar menekan "Saya Sudah Tiba".

---

## 9. Data Dummy (Seeder)

Perbarui seeder agar semua perubahan bisa diuji tanpa input manual, **tanpa merusak data yang sudah ada**:
- Customer dummy dengan **alamat dan titik lokasi lengkap di profil**, dan satu Customer dengan **alamat profil tidak lengkap** untuk menguji pemblokiran order.
- Order pada setiap kondisi baru: **dalam perjalanan dengan ETA berjalan**, **Mitra sudah tiba dengan hitung mundur berjalan**, **waktu tunggu habis dan siap klaim**, **klaim diajukan menunggu bantahan**, **klaim disetujui dengan kompensasi dan pengembalian sisa DP**, **dalam sengketa**, **kedaluwarsa tanpa klaim**, serta **tunai tanpa kompensasi**.
- Order DP yang sudah dibayar (untuk menguji tidak ada tombol pembayaran), order tunai (untuk menguji "Ubah ke Bayar DP"), dan order dengan invoice DP terbuka dan kedaluwarsa.
- Mitra dummy dengan **riwayat dana masuk dan keluar yang bervariasi** (pemasukan order, kompensasi, komisi tunai, penarikan berhasil dan gagal) agar halaman saldo terisi dan totalnya konsisten dengan ledger.
- **Nilai konfigurasi waktu yang kecil untuk pengembangan** (misalnya waktu tunggu beberapa menit) agar alur klaim bisa diuji cepat, tanpa mengubah nilai bawaan produksi yang masuk akal. Jelaskan cara mengubahnya di laporan.
- Seeder berjalan berulang tanpa error. Semua data **rekaan**. Data dummy tidak memanggil Xendit sungguhan (gunakan id yang jelas bertanda dummy). Catat akun uji di laporan.

---

## 10. Panduan Pengujian

Uji minimal skenario berikut (mode Test Xendit), dan **uji ulang fitur di sekitarnya**:

**Poin 1: Pembatasan**
- Customer membatalkan lebih dari 7 order dalam sehari tanpa pesan pembatasan. Saklar konfigurasi bila diaktifkan kembali memberlakukan pembatasan lagi. Pembatasan keamanan teknis tetap aktif.

**Poin 2: Alamat dari profil**
- Halaman order tidak memiliki formulir alamat, menampilkan pratinjau alamat dan titik lokasi dari profil, dan tautan ke profil berfungsi.
- Alamat profil tidak lengkap memblokir order dengan pesan jelas. Kolom alamat yang dikirim manual ke backend **diabaikan**.
- Mengubah alamat profil tidak mengubah order lama. Pengubahan saat ada order aktif ditolak bila aturan itu diterapkan.

**Poin 3: Kompensasi**
- "Saya Sudah Tiba" ditolak di luar radius atau tanpa lokasi, dan berhasil di dalam radius dengan hitung mundur berjalan serta notifikasi ke Customer.
- Customer menekan "Saya sudah di lokasi" atau "butuh beberapa menit lagi" (sekali): perilaku sesuai dan klaim ditutup atau waktu bertambah.
- Klaim ditolak bila waktu belum habis, Mitra di luar radius, tidak ada pesan chat atau pemberitahuan yang terkirim, foto kurang dari 2, atau Customer sempat merespons.
- Klaim lengkap, Customer diam: setelah jendela bantahan, order dibatalkan, **kompensasi masuk saldo Mitra**, **sisa DP dikembalikan ke Customer** (Test Xendit), dan tidak ada kredit atau pengembalian ganda.
- Customer membantah: status sengketa, **DP tetap ditahan**, kedua pihak melihat status dengan jelas.
- Order tunai: dibatalkan tanpa kompensasi dan tercatat sebagai pelanggaran. Mitra tidak mengajukan klaim dan tidak memulai: kedaluwarsa dan DP dikembalikan penuh.
- Foto klaim tersimpan privat, bernama acak, dan hanya dapat diakses pihak berwenang. Notifikasi realtime tiba di sisi yang tepat.
- Tombol klaim terkunci dengan keterangan syarat yang kurang. Pernyataan kejujuran tersimpan.

**Poin 4 dan 5: DP dan metode**
- Setelah DP dibayar: tidak ada tombol "Lanjutkan Pembayaran DP" atau "Ubah ke Bayar DP", tampil lencana "DP sudah dibayar" dan sisa tunai, dan Customer diarahkan ke riwayat pesanan.
- Saat baru kembali dari Xendit (webhook belum masuk): tampil "Memverifikasi pembayaran..." tanpa tombol pembayaran.
- Backend menolak pembuatan invoice baru, pelanjutan, atau perubahan metode bila DP sudah dibayar, dan menolak DP ke tunai. Order tunai masih bisa diubah ke DP. Pembayaran ganda tidak terjadi dan dikembalikan bila terlanjur masuk.
- Layar Mitra menampilkan jumlah tunai yang benar sesuai metode.

**Poin 6: Saldo**
- Halaman ringkasan, Dana Masuk, dan Dana Keluar menampilkan data dari ledger dengan filter, pencarian, dan pagination. Total konsisten dengan ledger dan saldo.
- Tombol "Lihat Detail" menampilkan rincian lengkap (komisi, pembagian kompensasi, penarikan) tanpa data pribadi Customer. Mitra tidak bisa melihat transaksi Mitra lain.

**Poin 7: Estimasi tiba**
- Halaman order menampilkan perkiraan tiba (secepatnya dan terjadwal), dan jam ETA tersimpan saat Mitra menerima.
- Detail order dalam perjalanan menampilkan jam ETA, hitung mundur, dan indikator. Keterlambatan ditampilkan dengan ramah dan dicatat. Koordinat Mitra kosong ditangani tanpa error.

**Regresi dan umum**
- Katalog, pencarian, chat, register, profil, order tunai dan DP, pembatalan dan pengembalian dana, penolakan Mitra, penyelesaian dengan foto, penarikan saldo, dan webhook **tetap berfungsi seperti sebelumnya**.
- Tampilan responsif dengan state loading, kosong, dan error yang rapi.
- Tidak ada error di console browser, log Laravel, maupun respons API, dan secret serta data pribadi tidak muncul di log.

---

## 11. Laporan Akhir

### 11.1 `REPORT.md` (Tambahkan Bagian Baru, Jangan Hapus Isi Lama)
Tambahkan bagian **"Penyempurnaan Order, Kompensasi Customer Tidak Ada di Lokasi, dan Saldo Mitra"** yang berisi:
1. Ringkasan dan status akhir untuk **setiap dari tujuh poin** (selesai, sebagian, atau belum).
2. **Daftar perubahan lengkap**, dipisahkan antara yang **dibuat baru** dan yang **diubah** (migrasi, model, policy, controller, request, resource, route, event, job dan tugas terjadwal, seeder, komponen dan halaman frontend, konfigurasi). Untuk tiap item: nama file, status, penjelasan fungsi, alasan, dan apa yang berubah.
3. **Akar masalah** untuk poin perbaikan (khususnya tombol "Lanjutkan Pembayaran DP" yang masih muncul) dan bagaimana diperbaiki.
4. Penjelasan **saklar pembatasan bisnis** dan cara mengaktifkannya kembali.
5. Penjelasan **alamat dari profil**: perubahan pada halaman order, penetapan titik lokasi di profil, aturan snapshot, dan keputusan tentang pembatasan ubah alamat saat order aktif.
6. **Rancangan lengkap alur kompensasi**: diagram atau tabel status baru dan transisi, setiap lapisan bukti dan alasannya, nilai konfigurasi beserta nilai awalnya, perlakuan keuangan (kompensasi, komisi, pengembalian sisa DP, kasus tunai), jendela bantahan, kedaluwarsa, dan penanganan sengketa.
7. **Keterbatasan jujur** pada klaim kompensasi: GPS dapat dipalsukan, tidak adanya panel admin untuk menyelesaikan sengketa, dan cakupan pengembalian dana parsial per channel.
8. **Matriks aksi pembayaran** yang diterapkan dan hasil perbaikannya.
9. **Struktur halaman saldo** dan cara data dihitung dari ledger.
10. **Rumus ETA** beserta konstanta dan di mana dikonfigurasi.
11. Perubahan **syarat dan ketentuan** (versi baru, isi tambahan, dan catatan perlu ditinjau ahli hukum).
12. Keputusan desain dan asumsi.
13. Kontrak API baru atau yang berubah (endpoint, parameter, contoh respons) dan event realtime baru.
14. Data dummy, akun uji, dan **cara mengubah nilai konfigurasi untuk pengujian cepat**.
15. **Hasil pengujian** setiap skenario bagian 10, termasuk bagian yang tidak dapat diuji beserta alasannya.
16. **Bukti fitur lain tidak terganggu** (hasil uji regresi).
17. Keterbatasan, masalah yang diketahui, dan saran tahap berikutnya (misalnya panel admin untuk sengketa, sanksi berbasis penghitung pelanggaran, dan verifikasi lokasi yang lebih kuat).

Aturan penulisan: jujur dan sesuai kondisi kode, jangan menyatakan selesai bila belum diuji, dan **jangan menyertakan rahasia atau data pribadi asli**.

### 11.2 `XENDIT.md` (Perbarui Bila Relevan, Jangan Hapus Isi Lama)
Bila kompensasi menggunakan **pengembalian dana parsial**, tambahkan catatan hasil uji channel mana yang mendukung pengembalian parsial di mode Test, dan tindak lanjut manual bila tidak didukung. **Jangan menuliskan nilai secret key atau token.**

---

## 12. Checklist Penerimaan (Harus Lolos Semua)

- [ ] Semua file instruksi dan kode yang ada sudah dibaca dan diikuti, dan fitur lain tidak terganggu.
- [ ] **Poin 1:** pembatasan bisnis (termasuk batas pembatalan harian) nonaktif lewat satu saklar konfigurasi yang dapat dihidupkan kembali, sementara pembatasan keamanan teknis tetap aktif.
- [ ] **Poin 2:** halaman order tidak lagi memiliki tambah alamat, menampilkan pratinjau alamat dari profil, backend selalu memakai alamat profil sebagai snapshot, dan alamat tidak lengkap memblokir order dengan arahan ke profil.
- [ ] **Poin 3:** tahap "Mitra sudah tiba" berfungsi dengan radius, hitung mundur, dan notifikasi. Klaim hanya bisa diajukan bila semua lapisan bukti terpenuhi. Customer dapat membantah, meminta tambahan waktu satu kali, dan menyatakan sudah di lokasi. Kompensasi, pengembalian sisa DP, kasus tunai, sengketa, dan kedaluwarsa tanpa klaim berjalan benar dan idempoten. UI Customer dan Mitra informatif.
- [ ] **Poin 4:** tidak ada tombol "Lanjutkan Pembayaran DP" setelah DP dibayar, metode terkunci, ada status "Memverifikasi pembayaran...", Customer diarahkan ke riwayat pesanan setelah bayar, dan backend menolak pembayaran atau perubahan ganda.
- [ ] **Poin 5:** hanya order tunai yang bisa diubah ke DP, DP ke tunai ditolak, dan matriks aksi pembayaran diterapkan.
- [ ] **Poin 6:** saldo Mitra memiliki halaman ringkasan, Dana Masuk, Dana Keluar, dan detail transaksi yang rinci, konsisten dengan ledger, dengan filter, pencarian, dan pagination.
- [ ] **Poin 7:** perkiraan tiba tampil di halaman order dan detail dalam perjalanan (jam, hitung mundur, indikator), tersimpan saat order diterima, dan keterlambatan ditangani dan dicatat.
- [ ] Syarat dan ketentuan diperbarui dan versinya dinaikkan.
- [ ] Seeder berjalan tanpa error dan data konsisten.
- [ ] Tidak ada error di console browser, log Laravel, maupun respons API.
- [ ] **`REPORT.md` sudah dibuat atau diperbarui** sesuai bagian 11, dan `XENDIT.md` diperbarui bila relevan, tanpa rahasia dan tanpa menghapus isi lama.