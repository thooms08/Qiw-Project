# INSTRUCTURE.md — Fitur Order, Pembayaran (Xendit), dan Saldo Mitra QIW

Dokumen ini adalah instruksi untuk AI Agent agar membangun **fitur pemesanan jasa (order)**, **pembayaran uang muka lewat Xendit**, **pembatalan dan pengembalian dana**, **penyelesaian layanan dengan bukti foto**, serta **saldo pemasukan Mitra** pada platform jasa harian on-demand **QIW**.

Alur besarnya: Customer memesan jasa Mitra, membayar (tunai di tempat, atau uang muka 40% lewat payment gateway), Mitra menerima atau menolak, Mitra datang dan bekerja, kedua pihak mengonfirmasi penyelesaian dengan bukti foto, lalu pemasukan Mitra tercatat di saldo.

---

## 0. Aturan Wajib Sebelum Mulai Coding

1. **Baca dulu seluruh file instruksi dan lampiran yang disertakan** di perintah ini, di antaranya `STYLE.md`, `STRUCTURE.md`, folder `.agents/`, serta file instruksi lain yang ada. Semuanya adalah acuan utama.
2. **Pelajari project yang sudah ada secara langsung**, terutama tahap sebelumnya (katalog dan tarif dinamis, chat realtime, register Mitra, profil): data tarif per menit/jam/hari, lokasi dan alamat pengguna, komponen global (termasuk pemilih wilayah dan pemilih titik lokasi bila ada), infrastruktur realtime, penyimpanan berkas privat, pola autentikasi Sanctum, pola routing, dan konvensi penamaan. Ikuti konvensi yang ada dan jangan membuat struktur sendiri yang bertentangan.
3. **Seluruh tampilan wajib mengikuti `STYLE.md`** (pewarnaan, tipografi, spacing, gaya komponen).
4. Ikuti skill AI dan aturan di `.agents/` sebagai standar pengembangan.
5. **Fitur harus berjalan lancar tanpa error sedikit pun**: tidak ada error di console browser, log Laravel, respons API, migrasi, maupun seeder. **Fitur ini menyangkut uang**, jadi ketelitian perhitungan, keamanan, dan penanganan kondisi gagal lebih penting daripada kecepatan.
6. **Jangan merusak fitur yang sudah ada** (katalog, pencarian, chat, register, profil).
7. **Setelah seluruh pengembangan dan pengujian selesai, wajib membuat dua berkas dokumentasi** di root project:
   - **`REPORT.md`**: laporan hasil pekerjaan (aturan lengkap di bagian 15).
   - **`XENDIT.md`**: panduan untuk pemilik project tentang apa saja yang harus dikonfigurasi di dashboard developer Xendit (aturan lengkap di bagian 14). **AI tidak boleh mengasumsikan konfigurasi dashboard sudah dilakukan.** Apa pun yang perlu diatur di dashboard cukup **diinstruksikan** lewat `XENDIT.md`.
   
   Pekerjaan belum dianggap selesai sebelum kedua berkas dibuat.

---

## 1. Konteks Proyek (Ringkas)

- **Aktor:** Customer (pemesan), Mitra (penyedia jasa), Admin (verifikasi dan pengelola).
- **Teknologi:**
  - Backend: PHP, Laravel 13, REST API, Sanctum
  - Database: MySQL
  - Frontend: React.js, React Router, TailwindCSS, Vite
  - Pembayaran: **Xendit** (mode Test untuk pengembangan dan demo)
  - Realtime: infrastruktur yang sudah dibangun pada fitur chat (Pusher)
- **Arsitektur:** frontend dan backend terpisah, berkomunikasi lewat REST API.
- **Risiko platform yang harus ditangani lewat fitur ini** (dari dokumen proyek): pungutan liar atau biaya tambahan sepihak, transaksi di luar aplikasi, pembatalan sepihak, joki akun, dan kriminalitas di ruang privat.

---

## 2. Konfigurasi Xendit yang Sudah Tersedia

- **Secret key dan callback token Xendit sudah ditambahkan di file `.env` backend**, dan sudah didaftarkan pada konfigurasi layanan Laravel dengan nama `xendit` yang berisi `secret_key`, `callback_token`, dan `base_url` (`https://api.xendit.co`).
- Baca nilai **hanya lewat `config(...)`** dari konfigurasi layanan tersebut, **bukan `env(...)` langsung di kode aplikasi**. Jangan meminta kredensial baru, jangan menimpa nilai yang ada, dan jangan menambah variabel kredensial lain bila tidak perlu.
- **Secret key tidak boleh keluar dari backend**: tidak masuk ke frontend, respons API, log, repositori, `REPORT.md`, maupun `XENDIT.md`.
- Seluruh pengembangan memakai **mode Test**. Kredensial yang tersedia diasumsikan kunci Test. Jangan pernah mengaktifkan atau menyiapkan penggunaan kunci Live dalam kode.
- Panggilan ke Xendit memakai autentikasi HTTP Basic (secret key sebagai username, password kosong) lewat klien HTTP Laravel atau SDK resmi Xendit untuk PHP. Pilih salah satu, beri **timeout**, tangani error dengan rapi, dan jelaskan pilihannya di laporan.
- **Verifikasi awal wajib:** sebelum membangun fitur, pastikan konfigurasi terbaca dan satu panggilan uji ke Xendit berhasil (misalnya membuat lalu menutup invoice uji). Catat hasilnya di laporan. Bila gagal, hentikan dan laporkan penyebabnya (kunci salah, izin kunci kurang, dan sebagainya) beserta apa yang harus dilakukan pemilik project.

---

## 3. Cakupan dan Batasan Tahap Ini

**Termasuk:**
- Halaman dan logika order Customer, termasuk syarat dan ketentuan.
- Pembayaran tunai dan pembayaran uang muka (DP) lewat Xendit, webhook, dan pengembalian dana otomatis.
- Pembatalan oleh Customer, penolakan oleh Mitra, kedaluwarsa otomatis.
- Alur perjalanan, pengerjaan, dan penyelesaian dengan bukti foto dan geser untuk konfirmasi.
- Riwayat pesanan Customer dan Mitra, serta halaman saldo pemasukan Mitra.
- Notifikasi realtime perubahan status, data dummy, `REPORT.md`, dan `XENDIT.md`.

**Tidak termasuk (jangan dibangun sekarang):**
- **Pencairan saldo Mitra (penarikan ke rekening).** Saldo hanya ditampilkan. Fitur pencairan dibahas di tahap berikutnya.
- Panel admin (peninjauan, sengketa, pengaturan komisi), rating dan ulasan setelah selesai, biaya tambahan (add-on), tombol SOS, dan panggilan suara.
- Namun **struktur data harus siap** untuk fitur-fitur itu (misalnya total harga yang bisa bertambah, order yang berstatus selesai bisa dinilai).

---

## 4. Aturan Bisnis

### 4.1 Metode Pembayaran
Customer memilih salah satu dari dua metode:

| Metode | Aturan |
|---|---|
| **Tunai (cash)** | **Tanpa DP.** Customer membayar **lunas 100% secara tunai di tempat setelah pekerjaan selesai.** |
| **Bayar langsung (Xendit)** | Customer hanya dapat membayar **uang muka (DP) sebesar 40%** dari total biaya. Customer **tidak dapat membayar lunas** lewat gateway. Pilihan channel (transfer bank/virtual account, e-wallet, QRIS, dan lainnya) ditampilkan oleh halaman pembayaran Xendit. |

**Sisa pembayaran metode Xendit (60%)** dibayar **tunai langsung kepada Mitra setelah pekerjaan selesai.** Tampilkan ini dengan sangat jelas di halaman order, agar Customer tidak ambigu soal berapa yang dibayar sekarang dan berapa yang dibayar nanti.

### 4.2 Perhitungan Biaya
- Total biaya dihitung dari **tarif Mitra x durasi**, dengan satuan **per menit, per jam, atau per hari** sesuai tarif dinamis pada katalog. Customer memilih satuan dan durasi (nilai dari halaman detail katalog dibawa ke halaman order dan bisa diubah).
- **Seluruh perhitungan diulang di backend.** Jangan pernah mempercayai angka dari frontend. Tarif, durasi, total, DP, dan sisa dihitung server.
- Simpan **salinan tarif (snapshot)** pada order (tarif, satuan, durasi, subtotal, total, DP, sisa) sehingga perubahan tarif Mitra kemudian tidak mengubah order yang sudah dibuat.
- Gunakan **bilangan bulat dalam Rupiah** (tanpa pecahan) untuk semua nominal. Tetapkan aturan pembulatan DP yang jelas (misalnya DP = 40% dibulatkan ke Rupiah terdekat, sisa = total dikurangi DP, sehingga DP + sisa selalu sama dengan total). Jelaskan aturannya di laporan.
- Periksa **nominal minimum** yang diterima Xendit untuk invoice. Bila DP di bawah batas minimum, tampilkan pesan yang jelas dan nonaktifkan metode Xendit untuk order itu (tunai tetap tersedia).
- Rancang agar total bisa **bertambah di tahap berikutnya** (biaya tambahan yang disetujui Customer), tanpa mengubah struktur utama.

### 4.3 Komisi Platform dan Aliran Dana
- Platform mengambil **komisi persentase** dari total biaya. Nilai komisi **dapat dikonfigurasi** (simpan sebagai pengaturan, bukan angka tertanam di banyak tempat). Tetapkan nilai awal yang wajar, jelaskan di laporan, dan pastikan **komisi tidak boleh melebihi nilai DP** (40% dari total).
- **Order metode Xendit:** DP diterima di akun Xendit QIW (ditahan platform). Setelah order **selesai**, saldo Mitra **dikredit sebesar DP dikurangi komisi**. Sisa 60% diterima Mitra langsung secara tunai dari Customer.
- **Order tunai:** Mitra menerima 100% tunai dari Customer. Setelah order **selesai**, **komisi dicatat sebagai kewajiban Mitra** (mengurangi saldo atau tercatat sebagai tagihan komisi).
- Catat semua perubahan saldo pada **buku besar (ledger) yang tidak bisa diubah** (lihat bagian 8). Saldo dihitung dari ledger, bukan angka yang ditimpa-timpa.
- Disarankan: bila tagihan komisi tunai Mitra melewati batas tertentu (dapat dikonfigurasi), Mitra tidak dapat menerima order tunai baru sampai dilunasi pada tahap pencairan/penyelesaian berikutnya. Tentukan dan jelaskan keputusannya di laporan.

### 4.4 Syarat dan Ketentuan
- Buat **halaman Syarat dan Ketentuan** di frontend (dapat dibuka dari halaman order).
- Isi minimal: aturan DP 40% dan sisa tunai, kebijakan pembatalan dan pengembalian dana, larangan bertransaksi di luar aplikasi, kewajiban foto bukti pelaksanaan, batas waktu respons Mitra, aturan biaya tambahan (harus lewat aplikasi), pembatasan tanggung jawab platform sebagai perantara, privasi data (alamat dan foto), dan sanksi pelanggaran. Tulis dengan bahasa yang jelas.
- Isi dasar ini adalah **rancangan yang perlu ditinjau ahli hukum sebelum digunakan sungguhan**. Cantumkan catatan itu di laporan.
- Sediakan **versi** untuk dokumen ini. Backend **mencatat versi dan waktu persetujuan** Customer pada setiap order.

### 4.5 Batasan Anti-Penyalahgunaan
- Batasi **jumlah order aktif yang berstatus menunggu** per Customer dan **jumlah pembatalan per hari** per Customer (nilai dapat dikonfigurasi dan dijelaskan di laporan), sesuai kebijakan pembatasan pembatalan di dokumen proyek.
- Customer tidak bisa memesan dari dirinya sendiri (bila satu akun punya dua peran) dan **hanya Mitra berstatus disetujui yang bisa dipesan**.
- Customer tidak bisa memesan dari Mitra yang sudah punya order yang bentrok bila aturan ketersediaan sudah ada. Bila belum ada, cukup catat sebagai saran tahap berikutnya.

---

## 5. Siklus Status Order

Rancang **mesin status (state machine)** di backend. Setiap perpindahan status hanya boleh terjadi melalui aturan di tabel berikut dan **ditolak bila tidak sesuai**.

| Status | Arti | Tab Customer |
|---|---|---|
| Menunggu pembayaran | Order metode Xendit dibuat, menunggu DP dibayar | Pending |
| Menunggu konfirmasi | Tunai (langsung), atau DP sudah dibayar. Menunggu Mitra | Pending |
| Dalam perjalanan | Mitra menerima order dan menuju lokasi | Dalam perjalanan |
| Sedang diproses | Mitra tiba dan memulai pekerjaan | Layanan diproses |
| Selesai | Kedua pihak sudah mengonfirmasi penyelesaian | Layanan selesai, Riwayat |
| Dibatalkan | Dibatalkan Customer, atau dibatalkan Mitra karena kendala | Riwayat |
| Ditolak | Mitra menolak | Riwayat |
| Gagal / kedaluwarsa | Pembayaran tidak dilakukan tepat waktu, atau Mitra tidak merespons tepat waktu | Riwayat |

Transisi yang diizinkan:

- Menunggu pembayaran → Menunggu konfirmasi (pembayaran DP sukses terkonfirmasi webhook).
- Menunggu pembayaran → Gagal/kedaluwarsa (invoice kedaluwarsa) atau Dibatalkan (Customer membatalkan).
- Menunggu konfirmasi → Dalam perjalanan (Mitra menerima), Ditolak (Mitra menolak), Dibatalkan (Customer membatalkan), atau Gagal/kedaluwarsa (Mitra tidak merespons dalam batas waktu).
- Dalam perjalanan → Sedang diproses (Mitra memulai pekerjaan), atau Dibatalkan (Mitra membatalkan karena kendala, dengan alasan).
- Sedang diproses → Selesai (syarat bagian 9 terpenuhi).

Ketentuan penting:
- **Customer hanya boleh membatalkan saat status masih menunggu pembayaran atau menunggu konfirmasi** (belum dikonfirmasi Mitra). Setelah itu pembatalan oleh Customer **ditolak backend** meskipun tombolnya disembunyikan.
- **Batas waktu respons Mitra** dapat dikonfigurasi (nilai awal ditentukan AI dan dijelaskan di laporan). Gunakan **tugas terjadwal** untuk menutup order yang melewati batas, dengan pengembalian dana otomatis bila DP sudah dibayar.
- **Batas waktu pembayaran DP** mengikuti masa berlaku invoice (dapat dikonfigurasi).
- Catat **riwayat perpindahan status** (status, siapa, kapan, alasan) untuk setiap order.
- Gunakan **transaksi database dan penguncian baris** pada perpindahan status agar **kondisi balapan** tidak merusak data, misalnya Customer membatalkan tepat saat Mitra menerima, atau webhook dan pembatalan terjadi bersamaan. Hanya satu yang boleh menang, yang lain mendapat pesan yang jelas.
- Setiap aksi harus **idempoten**: klik ganda atau permintaan berulang tidak boleh menggandakan pembayaran, pengembalian dana, atau kredit saldo.

---

## 6. Halaman dan Alur Customer

### 6.1 Halaman Order (Checkout)
Dibuka dari tombol pesan pada halaman detail layanan di katalog. Tampilkan **informasi selengkap dan sedetail mungkin** agar Customer tidak ambigu:

- **Layanan dan Mitra:** nama layanan, jenis, foto, nama Mitra, status verifikasi, rating.
- **Rincian biaya:** tarif dan satuan, durasi yang dipilih (bisa diubah, dengan satuan menit/jam/hari), subtotal, **total biaya**, serta bila metode Xendit: **DP 40% yang dibayar sekarang** dan **sisa 60% yang dibayar tunai ke Mitra setelah selesai**. Untuk metode tunai: **tanpa DP, bayar lunas di tempat setelah selesai**. Rincian berubah langsung saat metode atau durasi diubah.
- **Jadwal:** pilihan "Secepatnya" atau jadwal tanggal dan jam tertentu (dengan batasan wajar).
- **Alamat lokasi pekerjaan yang lengkap:**
  - Pilih alamat yang tersimpan di profil atau isi alamat berbeda.
  - Wilayah bertingkat (provinsi, kabupaten/kota, kecamatan, kelurahan/desa) memakai komponen global yang sudah ada, ditambah **alamat detail**, **patokan**, dan **catatan untuk Mitra**.
  - **Titik lokasi di peta** (koordinat) wajib, dengan titik awal dari geolokasi peramban yang bisa digeser. Titik ini dipakai untuk tautan Google Maps dan perkiraan waktu tiba.
  - Tampilkan **ringkasan alamat final** yang jelas sebelum memesan.
- **Metode pembayaran:** pilihan Tunai atau Bayar langsung, dengan penjelasan singkat setiap metode.
- **Syarat dan ketentuan:** **checkbox wajib** yang menyatakan Customer telah membaca dan menyetujui, dengan tautan ke halaman Syarat dan Ketentuan. **Tombol pesan/bayar nonaktif sampai dicentang**, dan **backend juga menolak order tanpa persetujuan** (jangan hanya mengandalkan frontend).
- **Pengingat:** informasi bahwa Customer tidak boleh bertransaksi di luar aplikasi dan harus memotret saat Mitra bekerja (minimal 3 foto).
- Tombol aksi menjelaskan konsekuensinya, misalnya "Pesan dan Bayar DP" atau "Pesan (Bayar Tunai di Tempat)".
- Cegah pengiriman ganda. Tangani semua error dengan pesan jelas.

### 6.2 Alur Setelah Memesan
- **Tunai:** order langsung berstatus menunggu konfirmasi, dan Mitra diberi tahu.
- **Xendit:** backend membuat order (menunggu pembayaran) dan **invoice Xendit senilai DP**, lalu mengarahkan Customer ke halaman pembayaran Xendit. Setelah membayar, Customer kembali ke halaman status order di aplikasi.
- Halaman status memeriksa status **dari backend** (polling ringan atau notifikasi realtime) karena **status pembayaran hanya sah bila dikonfirmasi webhook atau pengecekan server ke Xendit**, bukan karena Customer dialihkan kembali ke halaman sukses.
- Bila Customer menutup halaman pembayaran, order tetap menunggu pembayaran dan ia dapat **melanjutkan pembayaran** dari halaman pesanan selama invoice masih berlaku.

### 6.3 Halaman Riwayat Layanan Customer
Halaman dengan **tab**:
1. **Layanan pending** (menunggu pembayaran dan menunggu konfirmasi)
2. **Dalam perjalanan**
3. **Layanan sedang diproses**
4. **Layanan selesai**
5. **Riwayat layanan** (berisi seluruh layanan yang **gagal, batal, ditolak, atau selesai**)

Setiap kartu menampilkan kode order, layanan, Mitra, jadwal, total, metode dan status pembayaran, status, serta waktu. Sediakan **badge jumlah** per tab, **pagination**, state kosong yang rapi, dan pembaruan **realtime** saat status berubah.

### 6.4 Halaman Detail Order Customer
- Garis waktu status, informasi Mitra (nama, foto, tombol **chat** ke percakapan yang sudah ada), alamat dan catatan, rincian biaya, status pembayaran dan pengembalian dana, serta **perkiraan waktu tiba Mitra** saat dalam perjalanan.
- Aksi sesuai status: **batalkan** (hanya saat boleh), **lanjutkan pembayaran**, **unggah foto bukti pelaksanaan** (saat sedang diproses), dan buka chat.
- URL order memakai **kode order yang tidak berurutan dan tidak bisa ditebak**, bukan id berurutan.

### 6.5 Pembatalan oleh Customer
- Tersedia hanya saat status **menunggu pembayaran** atau **menunggu konfirmasi**.
- Customer **wajib memilih alasan** (misalnya: salah memilih layanan, mengubah jadwal, harga tidak sesuai, menemukan alternatif, alasan lain) dan **wajib menulis keterangan bila memilih "alasan lain"**. Tampilkan dialog konfirmasi yang jelas, termasuk **informasi pengembalian dana** bila DP sudah dibayar.
- Setelah dikonfirmasi: status menjadi dibatalkan, invoice yang belum dibayar **ditutup (expire)** di Xendit, dan bila DP sudah dibayar maka **pengembalian dana dijalankan (bagian 7.3)**.
- **Teks untuk Customer:** dana DP akan dikembalikan dalam waktu beberapa hari kerja. **Untuk dummy/mode Test**, pengembalian dana langsung diproses ke Xendit saat konfirmasi pembatalan sehingga saldo Test di Xendit berkurang.
- Mitra diberi tahu realtime bahwa order dibatalkan.

---

## 7. Integrasi Xendit

### 7.1 Pendekatan
Gunakan **Invoice (tautan pembayaran terhost Xendit)** sebagai metode utama, karena satu halaman pembayaran menyediakan banyak pilihan (virtual account, e-wallet, QRIS, dan lainnya) tanpa membangun antarmuka tiap channel. Bila dokumentasi resmi terbaru Xendit menganjurkan produk pengganti yang lebih tepat untuk kasus ini, AI boleh memilihnya dengan alasan yang dijelaskan di laporan. **Selalu rujuk dokumentasi resmi Xendit terbaru** karena detail API dapat berubah.

### 7.2 Membuat Pembayaran DP
- Buat invoice dengan **nominal sama dengan DP** (Rupiah, bilangan bulat), mata uang IDR, **external id unik per percobaan pembayaran** (mengandung kode order), deskripsi yang menyebut kode order dan layanan, masa berlaku sesuai konfigurasi, serta **alamat pengalihan sukses dan gagal ke halaman status order di frontend**.
- Simpan setiap percobaan pembayaran pada tabel pembayaran (bagian 8): id invoice, external id, nominal, status, channel (setelah dibayar), waktu bayar, dan data mentah webhook.
- Kirim data pelanggan seperlunya saja (nama dan email). **Jangan mengirim data sensitif** seperti NIK, alamat lengkap, atau foto.

### 7.3 Webhook (Callback)
Sediakan endpoint webhook publik untuk notifikasi Xendit (pembayaran berhasil, kedaluwarsa, dan status pengembalian dana). Aturan **wajib**:

1. **Verifikasi header token callback** dari Xendit dengan nilai `callback_token` pada konfigurasi, memakai **perbandingan waktu-konstan**. Token salah atau tidak ada ditolak dengan status 400 atau 401 tanpa memproses apa pun dan tanpa membocorkan alasan rinci.
2. **Idempoten:** notifikasi yang sama bisa datang berulang. Pemrosesan kedua dan seterusnya tidak boleh mengubah apa pun. Gunakan kunci unik (id event atau kombinasi id dan status).
3. **Validasi isi:** pastikan external id dikenal, **nominal yang dibayar sama dengan nominal DP yang diharapkan**, dan order masih dalam status yang wajar. Bila tidak cocok, catat sebagai anomali dan jangan menerima.
4. **Pengecekan balik ke Xendit (disarankan):** sebelum menandai dibayar, ambil status invoice langsung dari Xendit untuk memastikan benar-benar dibayar.
5. Balas cepat dengan status 200 setelah pencatatan, dan lakukan pekerjaan berat lewat antrean bila perlu.
6. **Pembayaran terlambat:** bila pembayaran masuk setelah order dibatalkan atau kedaluwarsa, **otomatis kembalikan dana** dan catat.
7. Jangan menulis token atau secret ke log. Log hanya identitas non-sensitif (id order, id invoice, status).
8. Route webhook tidak memakai autentikasi Sanctum, tetapi dilindungi oleh verifikasi token di atas dan pembatasan laju yang wajar.

### 7.4 Pengembalian Dana (Refund)
Pengembalian dana otomatis terjadi pada kondisi berikut, **hanya bila DP sudah dibayar lewat Xendit**:
- Customer membatalkan saat menunggu konfirmasi.
- Mitra menolak order.
- Order kedaluwarsa karena Mitra tidak merespons.
- Mitra membatalkan karena kendala.
- Pembayaran terlambat masuk setelah order tidak aktif.

Aturan:
- Gunakan API pengembalian dana Xendit dengan **nominal sebesar DP yang dibayar**, **reference id dan kunci idempotensi unik per order** agar tidak pernah terjadi pengembalian ganda, serta alasan yang sesuai daftar nilai yang diterima Xendit.
- Simpan **tabel pengembalian dana** (id refund Xendit, nominal, status, alasan, waktu) dan perbarui statusnya dari webhook pengembalian dana.
- **Penting: tidak semua channel pembayaran mendukung pengembalian dana lewat API** (misalnya sebagian pembayaran transfer bank/virtual account dan sebagian penerbit QRIS dapat tidak didukung). **Periksa dokumentasi resmi dan uji langsung di mode Test** channel mana yang berhasil. Bila pengembalian dana ditolak karena channel tidak didukung, **jangan menggagalkan pembatalan**: tandai pengembalian dana sebagai **memerlukan proses manual**, tampilkan status yang jujur kepada Customer ("sedang diproses oleh tim QIW"), dan catat jelas di laporan serta `XENDIT.md` bahwa pemilik project perlu menindaklanjuti (misalnya lewat fitur pengiriman dana ke rekening Customer, yang mungkin memerlukan izin kunci tambahan).
- Tangani kegagalan sementara (jaringan, batas waktu) dengan **percobaan ulang yang aman** melalui antrean, tanpa risiko ganda.
- Status pengembalian dana ditampilkan di detail order Customer: diproses, berhasil, atau memerlukan proses manual.

---

## 8. Struktur Data (Panduan)

Kembangkan struktur data yang ada dan tambahkan sesuai kebutuhan. Minimal mencakup:

- **Order:** kode order unik, Customer, Mitra, layanan, snapshot tarif (tarif, satuan, durasi, subtotal), total, DP, sisa, persentase dan nilai komisi, metode pembayaran, status, status pembayaran, jadwal, alamat lengkap (kode dan nama wilayah, alamat detail, patokan, catatan, koordinat), versi syarat yang disetujui dan waktu persetujuan, alasan batal atau tolak beserta pelaku, batas waktu respons, serta penanda waktu setiap tahap.
- **Riwayat status order.**
- **Pembayaran (percobaan bayar):** order, id dan external id Xendit, nominal, status, channel, waktu bayar, data mentah notifikasi.
- **Pengembalian dana.**
- **Bukti foto order:** order, jenis (bukti Customer atau bukti kehadiran/penyelesaian Mitra), jalur relatif berkas privat, waktu unggah, dan koordinat saat pengambilan bila tersedia.
- **Buku besar saldo Mitra (ledger):** Mitra, order, jenis entri (kredit DP bersih, komisi tunai, dan sebagainya), nominal bertanda (+/-), saldo setelah entri bila perlu, dan waktu. **Entri tidak boleh diubah atau dihapus**, koreksi dilakukan dengan entri baru.
- **Pengaturan:** persentase komisi, batas waktu respons, batas pembatalan, dan nilai lain yang dapat dikonfigurasi.
- Tambahkan **index** pada kolom yang sering dicari dan **batasan unik** untuk mencegah duplikasi (kode order, external id, kunci idempotensi, event webhook, refund per order).
- Semua nominal disimpan sebagai bilangan bulat Rupiah.

---

## 9. Penyelesaian Layanan dengan Bukti

### 9.1 Mitra Memulai Pekerjaan
- Setelah menerima order, Mitra menuju lokasi (bagian 10). Setelah tiba, Mitra menekan **"Mulai Pekerjaan"**, dan status berubah menjadi sedang diproses.
- Disarankan: catat **koordinat Mitra saat memulai** dan hitung jaraknya ke titik lokasi order. Bila terlalu jauh (ambang dapat dikonfigurasi), **jangan memblokir**, tetapi **tandai order untuk peninjauan admin** nantinya. Bila Mitra menolak izin lokasi, izinkan lanjut dan tandai "lokasi tidak tersedia".

### 9.2 Customer: Foto Bukti Pelaksanaan
- Saat status **sedang diproses**, Customer **wajib memotret minimal 3 foto** saat Mitra sedang bekerja, lalu **mengunggahnya**. Tetapkan batas maksimum jumlah foto yang wajar.
- Gunakan **kamera perangkat langsung** (akses kamera peramban, dengan cadangan input kamera bawaan perangkat) agar benar-benar memotret saat itu, bukan memilih dari galeri. Tampilkan pratinjau, kemampuan **ulang foto**, **progres unggah**, dan penghitung "2 dari 3 foto".
- Aturan unggah foto sama dengan fitur lain: **maksimal 2 MB per foto**, validasi di frontend dan backend (tipe file sebenarnya), **diubah ke `.webp`**, nama acak, **penyimpanan privat Laravel** (bukan publik), tanpa metadata lokasi, disajikan lewat endpoint terautentikasi yang hanya mengizinkan Customer pemilik order, Mitra order itu, dan admin.
- Peringatan privasi: foto hanya untuk bukti pelaksanaan layanan.

### 9.3 Mitra: Konfirmasi Selesai
- Saat pekerjaan selesai, Mitra **wajib memotret Customer** (kamera langsung, satu foto, aturan penyimpanan sama seperti di atas), lalu **menggeser tombol "Geser untuk selesai"** dengan **gaya geser (slide-to-confirm) seperti aplikasi ojek online**.
- Tampilan konfirmasi menyebutkan **jumlah uang tunai yang harus diterima Mitra dari Customer** (100% total untuk order tunai, atau sisa 60% untuk order Xendit), dan Mitra menegaskan telah menerimanya lewat geseran tersebut.
- Komponen geser: ambang geser yang jelas (misalnya mendekati ujung), animasi halus, kembali ke awal bila dilepas sebelum ambang, mendukung layar sentuh dan mouse, serta **cadangan aksesibilitas** (keyboard atau tombol konfirmasi tambahan) dan pencegahan sentuh tidak sengaja. **Geseran hanya antarmuka**: backend tetap memvalidasi semua syarat dan status, bukan percaya pada geseran.
- Peringatan privasi dan etika di layar: pastikan Customer bersedia difoto dan foto hanya untuk verifikasi.

### 9.4 Kapan Order Dinyatakan Selesai
- Order berstatus **selesai** bila **kedua syarat terpenuhi**: Customer telah mengunggah minimal 3 foto, **dan** Mitra telah mengonfirmasi (foto Customer + geser). Urutan keduanya bebas.
- Tampilkan kepada masing-masing pihak **kemajuan penyelesaian** (apa yang sudah dan belum dilakukan pihak sendiri dan pihak lawan).
- **Batas waktu bukti Customer:** bila Mitra sudah mengonfirmasi tetapi Customer tidak mengunggah foto dalam batas waktu yang dapat dikonfigurasi, order **otomatis diselesaikan** dan **ditandai "tanpa bukti Customer"** untuk peninjauan admin, agar Mitra tidak tertahan dananya tanpa batas. Beri pengingat realtime ke Customer sebelum batas waktu.
- Saat selesai, jalankan **penyelesaian keuangan sekali saja** (idempoten) sesuai bagian 4.3 dan catat pada buku besar.

---

## 10. Halaman dan Alur Mitra

### 10.1 Daftar Pesanan Mitra
Halaman dengan tab serupa Customer: **Pesanan baru (menunggu konfirmasi)**, **Dalam perjalanan**, **Sedang diproses**, **Selesai**, dan **Riwayat** (selesai, ditolak, dibatalkan, kedaluwarsa). Pesanan baru tampil dengan **hitung mundur batas waktu respons**, badge jumlah, dan **notifikasi realtime** saat ada order masuk.

### 10.2 Detail Pesanan dan Aksi
- Sebelum diterima, Mitra melihat layanan, jadwal, durasi, total, metode pembayaran (dan DP yang sudah dibayar), serta **wilayah umum** dan perkiraan jarak. **Alamat lengkap dan titik lokasi persisnya baru terbuka setelah Mitra menerima.** Ini menjaga privasi Customer.
- **Terima atau Tolak.**
  - **Terima:** status menjadi dalam perjalanan. Tampilkan **alamat lengkap, patokan, catatan, tautan Google Maps** ke lokasi Customer, serta **perkiraan waktu tiba** (bagian 10.3).
  - **Tolak:** Mitra **wajib memilih alasan** (misalnya: sedang tidak tersedia, jarak terlalu jauh, di luar keahlian, jadwal bentrok, alasan lain, dengan keterangan wajib untuk alasan lain). Setelah itu status menjadi ditolak dan **sistem otomatis mengembalikan DP bila Customer membayar lewat Xendit** (bagian 7.4). Customer diberi tahu realtime beserta alasannya.
- **Batalkan karena kendala** (saat dalam perjalanan): Mitra wajib memberi alasan. Status menjadi dibatalkan, DP dikembalikan otomatis, dan kejadian dicatat untuk evaluasi tahap berikutnya.
- Setelah selesai atau tidak aktif, **alamat lengkap Customer kembali disembunyikan** dari Mitra (hanya wilayah umum yang tampil).
- **Email dan nomor telepon Customer tidak pernah ditampilkan ke Mitra.** Koordinasi lewat chat dalam aplikasi (tombol chat pada detail order).

### 10.3 Tautan Maps dan Perkiraan Waktu Tiba
- **Tautan Google Maps:** buat dari koordinat titik lokasi Customer menggunakan format URL resmi Google Maps untuk pencarian atau petunjuk arah, dan buka di tab baru. Sertakan juga tombol petunjuk arah.
- **Perkiraan waktu tiba (rumus dummy):**
  - Hitung **jarak garis lurus** antara koordinat Mitra dan titik Customer (rumus haversine).
  - Kalikan dengan **faktor jalan** (misalnya 1,3) untuk mendekati jarak tempuh.
  - Bagi dengan **kecepatan rata-rata asumsi** (misalnya 30 km/jam) untuk mendapat waktu.
  - Tampilkan dalam format yang mudah dibaca, misalnya "sekitar 25 menit" atau "sekitar 1 jam 10 menit", dengan pembulatan yang wajar.
  - Konstanta (faktor jalan dan kecepatan) disimpan sebagai **konfigurasi**, dan label di antarmuka menegaskan bahwa ini **perkiraan**.
  - Bila koordinat Mitra tidak tersedia, tampilkan "perkiraan tidak tersedia" tanpa error.
- Perkiraan ini juga tampil ke Customer pada status dalam perjalanan.

### 10.4 Riwayat dan Saldo Mitra
- **Riwayat** pesanan lengkap seperti sisi Customer (tab, pencarian atau filter periode, pagination).
- **Halaman Saldo** menampilkan:
  - **Saldo pemasukan saat ini** (dihitung dari buku besar).
  - Ringkasan: total pendapatan bersih, pendapatan periode ini, jumlah order selesai.
  - **Tagihan komisi tunai** bila ada, dijelaskan dengan bahasa yang mudah dimengerti.
  - **Daftar mutasi** (tanggal, kode order, keterangan, nominal masuk atau keluar) dengan filter periode dan pagination.
  - Rincian per order: total, metode pembayaran, komisi, dan pemasukan bersih.
  - Keterangan bahwa **pencairan saldo belum tersedia** pada tahap ini (tanpa tombol palsu).
- Saldo **hanya berubah melalui entri buku besar** hasil penyelesaian order, tidak lewat edit manual.

---

## 11. Notifikasi dan Realtime

- Gunakan **infrastruktur realtime yang sudah ada** dari fitur chat. Kirim pembaruan lewat **channel privat per pengguna** dengan otorisasi yang benar.
- Notifikasi minimal: order baru (ke Mitra), order diterima atau ditolak, pembayaran DP terkonfirmasi, status pengembalian dana, Mitra memulai pekerjaan, pengingat unggah foto, order selesai, dibatalkan, dan kedaluwarsa.
- Tampilkan **badge jumlah** pada menu Pesanan di navigasi Customer dan Mitra, serta pembaruan daftar tanpa muat ulang halaman.
- Payload notifikasi **tidak boleh memuat data sensitif** (alamat lengkap, foto, nominal rinci bila tidak perlu). Cukup identitas order dan status baru, lalu klien mengambil detail dari API terautentikasi.
- Pastikan ada cadangan bila realtime terputus (muat ulang data saat tersambung kembali atau saat halaman dibuka).

---

## 12. Instruksi Backend Umum

Kamu boleh menambah migrasi, model, relasi, controller, request/validasi, resource, policy, event, job/antrean, tugas terjadwal, dan route API sesuai kebutuhan. Ikuti konvensi yang sudah ada.

- **Otorisasi:** Customer hanya mengakses order miliknya, Mitra hanya order yang ditujukan kepadanya. Gunakan **policy**. Pengenal publik memakai **kode order**, bukan id berurutan.
- **Validasi ketat** dan daftar kolom yang diizinkan. Frontend tidak boleh menentukan harga, status, komisi, atau status pembayaran.
- **Rate limiting** pada pembuatan order, pembatalan, unggah foto, dan webhook.
- **Tugas terjadwal** untuk: menutup order yang kedaluwarsa (pembayaran dan respons Mitra), menyelesaikan otomatis order tanpa bukti Customer setelah batas waktu, serta mencoba ulang pengembalian dana yang tertunda. Pastikan penjadwal berjalan dan didokumentasikan cara menjalankannya.
- **Antrean** untuk pekerjaan yang memanggil layanan luar bila diperlukan. Jelaskan cara menjalankan pekerja antrean di laporan.
- **Penanganan error layanan luar:** timeout, respons tidak valid, dan Xendit tidak dapat dihubungi tidak boleh membuat order setengah jadi. Gunakan transaksi dan status yang jelas, serta pesan yang ramah kepada pengguna.
- **Log:** catat peristiwa penting (pembayaran, refund, perubahan status) tanpa data pribadi berlebihan dan tanpa secret.
- Data pribadi Customer (email, telepon, alamat lengkap) hanya dibuka sesuai aturan bagian 10.2.

---

## 13. Instruksi Frontend Umum

- Seluruh antarmuka **modern, bersih, mobile-first**, sesuai `STYLE.md`, dengan **state loading (skeleton), kosong, dan error** yang rapi serta pesan kesalahan per kolom dari validasi API.
- Gunakan dan buat **komponen global yang reusable** (kartu order, lencana status, garis waktu status, ringkasan biaya, pemilih alamat/titik lokasi, pengambil foto kamera, komponen geser untuk konfirmasi, dialog alasan pembatalan).
- Tambahkan menu **Pesanan** pada navigasi Customer, serta **Pesanan** dan **Saldo** pada navigasi Mitra (bottom bar di mobile, top bar di desktop), mengikuti pola navigasi yang ada, lengkap dengan badge.
- Tombol pesan pada **detail layanan di katalog** terhubung ke halaman order. Tombol chat pada detail order terhubung ke fitur chat yang sudah ada.
- Hindari pengiriman ganda, tampilkan **dialog konfirmasi** pada aksi yang tidak bisa dibatalkan, dan pastikan nominal selalu diformat Rupiah dengan konsisten.
- **Akses kamera:** tangani kondisi izin ditolak, kamera tidak tersedia, dan perangkat tanpa dukungan dengan pesan serta cadangan yang jelas.

---

## 14. Panduan untuk `XENDIT.md`

AI **wajib membuat `XENDIT.md`** berisi langkah-langkah yang **harus dilakukan pemilik project di dashboard developer Xendit** (AI tidak dapat melakukannya). Tulis dalam Bahasa Indonesia, berurutan, dan mudah diikuti. Isi minimal:

1. **Mode Test:** pastikan dashboard berada di mode Test dan kunci yang dipakai adalah kunci Test.
2. **Izin kunci API:** daftar izin yang dibutuhkan fitur ini (misalnya menerima pembayaran dengan akses tulis, transaksi dengan akses baca, serta izin pengembalian dana sesuai dokumentasi Xendit) dan **izin tambahan bila diperlukan cadangan pengembalian dana manual lewat pengiriman dana**. Jelaskan bahwa **perubahan izin kunci mungkin mengharuskan membuat kunci baru**, lalu nama kunci lama harus dicabut.
3. **Pengaturan webhook:** daftar jenis notifikasi yang harus diaktifkan (pembayaran invoice berhasil, invoice kedaluwarsa, status pengembalian dana) dengan **URL lengkap yang harus diisi** (berdasarkan route yang AI buat), serta cara mengambil dan memeriksa **token verifikasi** yang sudah ada di `.env`.
4. **URL publik untuk pengembangan lokal:** karena webhook tidak bisa mencapai komputer lokal, jelaskan cara memakai terowongan (tunnel) ke backend lokal, cara memperbarui URL webhook di dashboard, dan cara mengatur URL pengalihan agar menuju frontend.
5. **Channel pembayaran:** pastikan channel yang ingin ditampilkan (virtual account, e-wallet, QRIS, dan lainnya) aktif pada mode Test, dan cara mengaktifkannya.
6. **Cara menguji pembayaran di mode Test:** langkah mensimulasikan pembayaran per channel, termasuk QRIS dan virtual account.
7. **Cara menguji pengembalian dana di mode Test**, termasuk **channel mana yang ternyata tidak mendukung pengembalian dana lewat API** berdasarkan hasil uji AI, serta tindak lanjut manualnya.
8. **Saldo Test:** keterangan bahwa pengembalian dana Test mengurangi saldo Test di Xendit, dan cara menambah saldo Test bila diperlukan.
9. **Batasan:** nominal minimum per channel, masa berlaku invoice, dan batas laju.
10. **Daftar periksa sebelum beralih ke Live** (verifikasi bisnis, kunci Live terpisah dengan nama yang jelas, token verifikasi Live, pembatasan alamat IP bila tersedia, webhook Live, dan pengujian ulang).
11. **Pemecahan masalah umum**, misalnya webhook ditolak karena token salah, status tidak berubah setelah bayar karena URL webhook tidak terjangkau, dan pengembalian dana ditolak.
12. Tandai dengan jelas bagian yang **perlu dicek ulang ke dokumentasi resmi Xendit terbaru** karena tampilan dashboard dan detail produk dapat berubah.

**Jangan menuliskan nilai secret key atau token apa pun** di `XENDIT.md`. Cukup nama variabel dan lokasi pengecekannya.

---

## 15. Laporan Akhir — Wajib Membuat `REPORT.md`

Setelah seluruh pengembangan **dan pengujian** selesai, AI Agent **wajib membuat `REPORT.md`**. Bila `REPORT.md` sudah ada dari tahap sebelumnya, **tambahkan bagian baru untuk tahap order dan saldo ini tanpa menghapus isi lama**. Laporan harus jujur, akurat, dan mencerminkan kondisi kode sebenarnya.

### 15.1 Isi Minimal
1. **Ringkasan pekerjaan** dan status akhir (selesai, sebagian, atau belum).
2. **Daftar perubahan lengkap**, dipisahkan antara yang **dibuat baru** dan yang **diubah**, untuk migrasi, model, policy, controller, request/validasi, resource, route API, event, job dan tugas terjadwal, seeder, komponen dan halaman frontend, konfigurasi, dan dependensi. Setiap item: nama file, status (baru/diubah), **penjelasan fungsi dan alasannya**, serta apa yang berubah untuk file yang diubah.
3. **Penjelasan alur order** dari pembuatan sampai selesai, termasuk mesin status dan tabel transisi yang diterapkan.
4. **Penjelasan perhitungan biaya, DP, sisa, pembulatan, dan komisi**, beserta contoh angka.
5. **Penjelasan integrasi Xendit:** produk yang dipakai (Invoice atau lainnya) dan alasannya, cara membuat pembayaran, **cara kerja webhook beserta lapisan keamanannya** (token, idempotensi, validasi nominal), penanganan pembayaran terlambat, dan hasil verifikasi awal koneksi.
6. **Penjelasan pengembalian dana:** kondisi otomatis, hasil uji **channel mana yang berhasil dan mana yang tidak** di mode Test, mekanisme cadangan proses manual, dan tindak lanjut yang dibutuhkan.
7. **Penjelasan penyelesaian layanan:** bukti foto, komponen geser, aturan selesai, batas waktu otomatis, dan penandaan peninjauan admin.
8. **Penjelasan privasi:** data yang disembunyikan dari Mitra sebelum dan sesudah order, penyimpanan foto privat, dan isi notifikasi realtime.
9. **Penjelasan saldo Mitra:** buku besar, jenis entri, cara menghitung saldo, dan perlakuan komisi tunai.
10. **Rumus perkiraan waktu tiba** beserta konstanta yang dipakai dan di mana dikonfigurasi.
11. **Syarat dan ketentuan:** ringkasan isi, versi, dan **catatan bahwa perlu ditinjau ahli hukum**.
12. **Keputusan desain dan asumsi**, termasuk nilai awal komisi, batas waktu, dan batas pembatalan.
13. **Kontrak API:** daftar endpoint, contoh parameter dan respons, serta route webhook.
14. **Konfigurasi dan cara menjalankan**: penjadwal, antrean, variabel lingkungan yang dipakai (nama saja), dan langkah menjalankan backend dan frontend.
15. **Data dummy dan akun uji.**
16. **Hasil pengujian** untuk setiap skenario di bagian 17.
17. **Kepatuhan terhadap instruksi**: daftar centang yang mencocokkan setiap poin `INSTRUCTURE.md` dengan hasil (selesai/sebagian/tidak) dan catatan.
18. **Keterbatasan, masalah yang diketahui, dan saran tahap berikutnya** (pencairan saldo, panel admin, rating, biaya tambahan, SOS, dan sengketa).
19. **Rujukan ke `XENDIT.md`** untuk hal-hal yang perlu dilakukan pemilik project.

### 15.2 Aturan Penulisan
- Jangan menyatakan sesuatu "selesai" bila belum benar-benar dibuat dan diuji. Sebutkan terus terang bagian yang gagal atau menyimpang beserta alasannya.
- Gunakan Markdown yang rapi (judul bertingkat, tabel, blok kode).
- **Jangan menyertakan rahasia atau data pribadi asli** (secret key, token, isi `.env`, NIK asli).

---

## 16. Data Dummy (Seeder)

Perbarui seeder agar seluruh alur bisa dilihat tanpa input manual:
- Gunakan **akun Customer dan Mitra dummy yang sudah ada** (Mitra berstatus disetujui).
- Buat **order dummy di setiap status** (menunggu pembayaran, menunggu konfirmasi, dalam perjalanan, sedang diproses, selesai, dibatalkan, ditolak, kedaluwarsa) untuk **kedua metode pembayaran**, sehingga setiap tab Customer dan Mitra terisi.
- Sertakan data **pembayaran, pengembalian dana, bukti foto, riwayat status, dan buku besar** yang **konsisten** dengan status dan perhitungan (DP 40%, sisa, komisi, saldo). Data dummy tidak memanggil Xendit sungguhan (gunakan id Xendit yang jelas bertanda dummy).
- Foto bukti dummy melewati alur penyimpanan yang sama (privat dan berformat WebP). Bila tidak ada akses internet, hasilkan gambar placeholder secara lokal.
- Pastikan saldo Mitra dummy dapat dilihat dengan data mutasi yang masuk akal.
- Seeder berjalan berulang tanpa error dan tidak merusak data tahap sebelumnya. Semua data **rekaan**. Catat akun uji di laporan.

---

## 17. Panduan Pengujian

Uji minimal skenario berikut (mode Test Xendit):

**Order dan perhitungan**
- Hitung biaya untuk satuan menit, jam, dan hari. **Backend menghitung ulang** dan menolak angka yang dimanipulasi dari frontend.
- DP 40% dan sisa benar, DP + sisa selalu sama dengan total, termasuk pada angka yang membutuhkan pembulatan.
- Metode tunai tanpa DP, metode Xendit hanya DP. DP di bawah nominal minimum ditangani dengan pesan jelas.
- Order tanpa mencentang syarat dan ketentuan **ditolak backend**.
- Informasi alamat tampil lengkap dan titik lokasi tersimpan.

**Pembayaran Xendit**
- Bayar DP lewat beberapa channel Test (termasuk QRIS bila tersedia): status berubah menjadi menunggu konfirmasi **hanya setelah webhook atau pengecekan server**.
- Webhook dengan token salah atau tanpa token **ditolak**. Webhook ganda **tidak menggandakan** efek. Webhook dengan nominal tidak cocok **ditolak**.
- Invoice kedaluwarsa menjadi gagal/kedaluwarsa. Melanjutkan pembayaran dari halaman pesanan berfungsi.
- Pembayaran terlambat setelah order batal **otomatis dikembalikan**.

**Pembatalan dan pengembalian dana**
- Customer batal saat menunggu pembayaran dan saat menunggu konfirmasi: alasan wajib, pengembalian dana otomatis berjalan bila DP dibayar, dan **saldo Test di Xendit berkurang**.
- Customer **tidak bisa** membatalkan setelah Mitra menerima (ditolak backend).
- Mitra menolak (alasan wajib) dan DP otomatis dikembalikan. Mitra tidak merespons: order kedaluwarsa dan DP dikembalikan. Mitra batal karena kendala: DP dikembalikan.
- Pengembalian dana tidak pernah ganda walau aksi diulang. Channel yang tidak mendukung pengembalian dana ditangani dengan status proses manual tanpa merusak pembatalan.
- Kondisi balapan (batal dan terima bersamaan) menghasilkan satu pemenang dengan pesan jelas.

**Alur Mitra dan penyelesaian**
- Terima, lalu alamat lengkap, tautan Google Maps, dan perkiraan waktu tiba tampil. Sebelum diterima, alamat lengkap **tidak** terlihat. Setelah selesai, alamat kembali disembunyikan.
- Mulai pekerjaan, Customer unggah 3 foto (kurang dari 3 tidak bisa dianggap cukup), Mitra foto Customer dan geser konfirmasi. Order selesai hanya bila kedua syarat terpenuhi, dengan urutan bebas.
- Unggah foto: lebih dari 2 MB dan file bukan gambar ditolak. Foto tersimpan di penyimpanan privat dan tidak bisa diakses publik atau oleh pengguna lain.
- Batas waktu bukti Customer: order selesai otomatis dengan penanda peninjauan.
- Komponen geser berfungsi di layar sentuh dan mouse, dan memiliki cadangan aksesibilitas. Izin kamera ditolak ditangani dengan benar.

**Saldo**
- Order Xendit selesai: saldo Mitra bertambah sebesar DP dikurangi komisi. Order tunai selesai: komisi tercatat sebagai kewajiban. Selesai dua kali tidak menggandakan entri.
- Mutasi, ringkasan, dan filter periode sesuai buku besar.

**Privasi, keamanan, dan umum**
- Customer tidak melihat order Customer lain, Mitra tidak melihat order Mitra lain. Email dan telepon tidak tampil ke pihak lawan.
- Pembatasan order aktif dan pembatalan harian bekerja.
- Notifikasi realtime tiba di sisi yang tepat dan badge akurat.
- Tampilan responsif di mobile dan desktop, dengan state loading, kosong, dan error yang rapi.
- Tidak ada error di console browser, log Laravel, maupun respons API, dan secret tidak muncul di log.

---

## 18. Checklist Penerimaan (Harus Lolos Semua)

- [ ] Semua file instruksi (`STYLE.md`, `STRUCTURE.md`, `.agents/`, dll.) dan tahap sebelumnya sudah dibaca dan diikuti.
- [ ] Konfigurasi Xendit dibaca lewat konfigurasi layanan (bukan `env` langsung), secret tidak bocor ke frontend atau log, dan verifikasi koneksi awal sudah dilakukan.
- [ ] Halaman order menampilkan informasi lengkap (layanan, Mitra, rincian biaya dinamis, jadwal, alamat lengkap dengan titik lokasi, metode pembayaran) tanpa ambigu.
- [ ] Metode tunai tanpa DP (lunas di tempat), metode Xendit hanya DP 40% dengan sisa tunai ke Mitra, dan perhitungan dilakukan di backend.
- [ ] Checkbox syarat dan ketentuan wajib, halaman syarat dan ketentuan tersedia, dan persetujuan (versi dan waktu) dicatat dan diwajibkan backend.
- [ ] Pembayaran Xendit berjalan, status hanya berubah lewat webhook atau pengecekan server, webhook aman (token, idempoten, validasi nominal), dan pembayaran terlambat dikembalikan.
- [ ] Riwayat Customer memiliki lima tab (pending, dalam perjalanan, diproses, selesai, riwayat) dan realtime.
- [ ] Customer hanya bisa membatalkan saat menunggu pembayaran atau konfirmasi, dengan alasan wajib, dan pengembalian dana otomatis berjalan (DP kembali, saldo Test Xendit berkurang).
- [ ] Mitra dapat menerima atau menolak; penolakan mewajibkan alasan dan mengembalikan DP otomatis; kedaluwarsa dan pembatalan Mitra juga mengembalikan DP.
- [ ] Setelah menerima, Mitra mendapat tautan Google Maps dan perkiraan waktu tiba (rumus dummy yang dapat dikonfigurasi); sebelum itu alamat lengkap tersembunyi.
- [ ] Penyelesaian: Customer unggah minimal 3 foto, Mitra foto Customer dan geser konfirmasi; order selesai hanya bila keduanya terpenuhi; batas waktu otomatis berfungsi.
- [ ] Foto bukti: maksimal 2 MB, diubah ke `.webp`, privat, dan hanya dapat diakses pihak berwenang.
- [ ] Riwayat dan halaman Saldo Mitra berfungsi, saldo berasal dari buku besar yang tidak bisa diubah, dan pencairan tidak dibuat.
- [ ] Mesin status, penguncian, dan idempotensi mencegah kondisi balapan serta pengembalian atau kredit ganda.
- [ ] Pengembalian dana pada channel yang tidak didukung ditangani sebagai proses manual tanpa merusak alur, dan dilaporkan.
- [ ] Notifikasi realtime dan badge navigasi berfungsi tanpa membocorkan data sensitif.
- [ ] Seeder menghasilkan order di semua status untuk kedua metode dengan data konsisten, tanpa error.
- [ ] Tidak ada error di console browser, log Laravel, maupun respons API.
- [ ] **`REPORT.md` sudah dibuat/diperbarui** dan memuat seluruh poin di bagian 15.
- [ ] **`XENDIT.md` sudah dibuat** dan memuat seluruh poin di bagian 14, tanpa nilai rahasia.