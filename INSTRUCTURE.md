# INSTRUCTURE.md — Menyelesaikan Poin 2, 3, dan 6 yang Tertunda (Order dan Saldo QIW)

Dokumen ini adalah instruksi untuk AI Agent agar **menyelesaikan tiga poin penyempurnaan yang sebelumnya ditunda** pada platform jasa harian on-demand **QIW**: **saldo Mitra yang rinci (poin 6)**, **alamat order dari profil Customer (poin 2)**, dan **kompensasi bila Customer tidak ada di lokasi (poin 3, versi ringkas)**.

Poin 1, 4, 5, dan 7 **sudah selesai** (lihat laporan penyempurnaan sebelumnya). Jangan mengubahnya kecuali memang diperlukan oleh tiga poin ini.

> **Fokus hanya pada tiga poin ini dan jangan mengganggu fitur lain.**

---

## 0. Aturan Wajib

1. **Baca dulu seluruh file instruksi dan lampiran yang disertakan**, di antaranya `STYLE.md`, `STRUCTURE.md`, folder `.agents/`, serta **seluruh laporan sebelumnya** (termasuk laporan penyempurnaan yang berisi status poin 2, 3, dan 6 beserta rencananya).
2. **Pelajari kode yang sudah ada secara langsung** sebelum mengubah apa pun: mesin status order, ETA, matriks aksi pembayaran, pengaturan aplikasi, buku besar saldo, pengembalian dana, profil Customer, dan notifikasi realtime. **Gunakan ulang, jangan membuat duplikat.**
3. **Seluruh tampilan wajib mengikuti `STYLE.md`.** Ikuti skill AI dan aturan di `.agents/`.
4. **Fitur harus berjalan tanpa error sedikit pun** (console browser, log Laravel, respons API, migrasi, seeder).
5. **Aturan lama tetap berlaku**: nominal bilangan bulat Rupiah, perhitungan di backend, buku besar saldo tidak boleh diubah, webhook dan pengembalian dana idempoten, berkas privat, dan email atau telepon pengguna tidak tampil ke pihak lawan.
6. **Kerjakan bertahap** (bagian 1). Lanjut ke tahap berikutnya hanya setelah tahap sebelumnya **lolos uji dan di-commit terpisah**. **Jangan push atau merge ke `main` kecuali diminta secara terpisah.**
7. Semua waktu yang tampil memakai zona **Asia/Jakarta (WIB)**.
8. Setelah selesai, **perbarui laporan penyempurnaan** (bagian 6).

---

## 1. Urutan Pengerjaan

| Tahap | Pekerjaan |
|---|---|
| 0 | Pembersihan: hapus permanen batas pesanan aktif, dan hapus pembuatan data pesanan dari seeder |
| A | Poin 6: halaman saldo Mitra yang rinci |
| B | Poin 2: alamat order dari profil Customer |
| C | Poin 3: kompensasi Customer tidak ada di lokasi (**hanya bila tahap A dan B sudah stabil**) |

---

## 1.1 Tahap 0 — Pembersihan (Kerjakan Lebih Dulu)

**a. Hapus permanen batas jumlah pesanan aktif.** Batas "maksimal pesanan aktif per Customer" saat ini hanya dibungkus saklar pembatasan bisnis, sehingga akan aktif lagi bila saklar dihidupkan. **Hapus pengecekan ini dari backend dan frontend beserta nilai pengaturannya, dan hapus teks yang menyebutnya** (termasuk di syarat dan ketentuan). Customer boleh memesan berapa kali pun. Saklar pembatasan bisnis **tetap ada hanya untuk batas pembatalan harian**. Pencegahan klik ganda dan rate limiting keamanan tidak boleh berubah.

**b. Hapus pembuatan data pesanan dari seeder.** Pengguna akan menjalankan `php artisan db:seed` ulang dan **menguji pesanan lewat alur aplikasi yang sebenarnya**. Karena itu:
- **Hapus semua kode seeder yang membuat pesanan**, termasuk pemanggilannya dari seeder utama, dan **data lain yang bergantung pada pesanan** (pembayaran, pengembalian dana, bukti foto, riwayat status, entri buku besar saldo yang berasal dari pesanan, dan penarikan dummy yang terkait). Periksa semua seeder dan fabrikasi data agar tidak ada yang tertinggal atau menunjuk ke pesanan yang tidak ada.
- **Pertahankan** seeder untuk akun (Customer, Mitra, Admin bila ada), profil dan alamat, katalog dan layanan, ulasan, percakapan chat, dan pengaturan aplikasi.
- Pastikan `php artisan db:seed` (dan `migrate:fresh --seed`) **berjalan bersih tanpa error** dan menghasilkan database **tanpa satu pun pesanan**.
- Pengujian otomatis boleh tetap membuat data sendiri lewat fabrikasi di dalam tes, tetapi **jangan lewat seeder**.
- Catat di laporan apa saja yang dihapus dari seeder, dan sampaikan bahwa **pengujian fitur saldo dan kompensasi dilakukan manual dengan membuat pesanan lewat aplikasi**.

---

## 2. Tahap A — Poin 6: Halaman Saldo Mitra yang Rinci

Halaman saldo yang ada sudah menampilkan riwayat transaksi. Pecah dan perkaya menjadi halaman yang saling terhubung, **seluruhnya dibaca dari buku besar yang sudah ada**:

1. **Ringkasan saldo:** saldo saat ini, total masuk dan keluar pada periode terpilih, tombol tarik saldo bila fitur itu ada, serta tautan ke dua halaman di bawah.
2. **Dana Masuk:** daftar semua dana yang masuk ke saldo (misalnya pemasukan bersih order DP yang selesai, pengembalian ke saldo bila penarikan gagal, dan kompensasi dari poin 3 nanti).
3. **Dana Keluar:** daftar semua dana yang keluar (misalnya penarikan saldo dan komisi order tunai bila tercatat sebagai pengurang).
4. **Detail transaksi:** tombol **"Lihat Detail"** pada setiap baris membuka halaman atau panel rincian.

**Isi daftar:** tanggal dan waktu, jenis dengan label yang mudah dipahami, kode order terkait, nominal, dan status. **Isi detail:** jenis, status, waktu, nominal, tautan ke order, **rincian perhitungan** (total order, metode pembayaran, DP yang diterima, komisi dalam persen dan nominal, pemasukan bersih), keterangan penarikan (rekening disamarkan, status, alasan bila gagal), dan **saldo sebelum dan sesudah** bila tersedia. **Jangan menampilkan data pribadi Customer.**

**Fitur pendukung:** filter periode (hari ini, 7 hari, bulan ini, rentang tanggal), pencarian kode order, pagination terpisah per halaman, navigasi antarhalaman (tab Ringkasan, Dana Masuk, Dana Keluar). Total yang tampil harus **sama dengan penjumlahan baris dan dengan buku besar**. Mitra hanya melihat transaksinya sendiri. Siapkan label untuk jenis entri baru agar jenis dari poin 3 otomatis tampil dengan jelas.

---

## 3. Tahap B — Poin 2: Alamat Order dari Profil Customer

Aplikasi menerapkan **1 akun = 1 alamat** (mencegah spam). Halaman order tidak lagi menyediakan pengisian alamat.

- **Cek dulu** apakah kolom alamat dan koordinat Customer sudah ada pada data pengguna dari tahap profil. Bila ada, gunakan. Bila belum, buat migrasi kecil seperlunya.
- **Hapus bagian tambah atau isi alamat** di halaman order (pemilih wilayah, alamat detail, dan pemilih titik khusus order). **Komponen global yang masih dipakai tempat lain (profil, register) tidak boleh dihapus.** Kolom "catatan untuk Mitra" tetap ada.
- **Tampilkan pratinjau alamat** dari profil di halaman order (wilayah lengkap, alamat detail, patokan, dan pratinjau titik lokasi) dengan tautan **"Ubah alamat di Profil"**.
- **Backend mengambil alamat dari profil Customer** dan **mengabaikan** kolom alamat apa pun dari frontend. Alamat disalin sebagai **snapshot** ke order, sehingga perubahan profil tidak mengubah order lama.
- **Penghitungan ETA dan pratinjau di checkout juga memakai koordinat profil di server**, bukan koordinat yang dikirim frontend.
- **Alamat atau titik lokasi profil tidak lengkap:** order diblokir dengan pesan jelas dan tombol menuju profil. Pastikan **profil Customer dapat menetapkan titik lokasi** (geolokasi peramban sebagai titik awal yang bisa digeser). Bila belum ada, tambahkan dengan perubahan sekecil mungkin.
- **Disarankan:** cegah pengubahan alamat profil selama ada order aktif, dengan penjelasan yang jelas. Jelaskan keputusannya di laporan.

---

## 4. Tahap C — Poin 3: Kompensasi Customer Tidak Ada di Lokasi (Versi Ringkas)

### Latar Belakang
Customer tidak bisa membatalkan setelah Mitra menerima order. Bila Mitra sudah tiba dan Customer tidak ada, Mitra rugi ongkos dan waktu. Fitur ini memberi kompensasi yang adil kepada Mitra.

### Alur
1. **Dalam perjalanan** → Mitra menekan **"Saya Sudah Tiba"** → status baru **Mitra tiba di lokasi (`partner_arrived`)**.
   - Hanya berhasil bila Mitra **berada dalam radius lokasi order** (koordinat perangkat dan akurasinya dibandingkan dengan titik order; radius dapat dikonfigurasi, nilai awal sekitar 200 meter). Di luar radius atau lokasi tidak tersedia: tolak dengan penjelasan yang jelas.
   - Catat waktu tiba, koordinat, dan jarak. **Mulai hitung mundur waktu tunggu** (dapat dikonfigurasi, nilai awal 15 menit). Untuk order terjadwal, hitungan dimulai pada waktu jadwal atau saat tiba, mana yang lebih akhir.
   - **Customer diberi tahu realtime** bahwa Mitra sudah tiba.
2. Dari status tiba di lokasi:
   - Mitra bertemu Customer dan menekan **"Mulai Pekerjaan"** → **sedang diproses** (alur lama berlanjut). "Mulai Pekerjaan" kini hanya dari status tiba di lokasi. Sesuaikan data lama dan seeder agar order yang sedang dalam perjalanan tidak rusak.
   - Customer menekan **"Saya sudah di lokasi"**: Mitra diberi tahu dan **klaim tidak dapat diajukan**.
   - Setelah hitung mundur habis dan Customer tidak merespons: tombol **"Customer tidak ada di lokasi"** aktif bagi Mitra. Sebelum itu tombol terkunci dengan keterangan alasannya. **Saat klaim diajukan, cek ulang bahwa Mitra masih berada dalam radius lokasi.**
3. **Klaim diajukan** → order **dibatalkan karena Customer tidak ada di lokasi** dan penyelesaian keuangan berjalan:
   - **Order DP:** **kompensasi = persentase dari DP** (dapat dikonfigurasi, nilai awal 50% dari DP, tidak melebihi DP), **dikreditkan ke saldo Mitra lewat buku besar** dengan jenis entri tersendiri. **Sisa DP dikembalikan otomatis kepada Customer** (pengembalian dana parsial). Bila channel tidak mendukung pengembalian parsial, gunakan mekanisme cadangan proses manual yang sudah ada dan tandai jelas. Tentukan dan jelaskan perlakuan komisi atas kompensasi. Semua **idempoten**, tanpa kredit atau pengembalian ganda.
   - **Order tunai:** dibatalkan **tanpa kompensasi**, dan alasan pembatalan dicatat sebagai Customer tidak ada di lokasi.
4. **Pengaman agar dana tidak tertahan:** bila setelah hitung mundur habis tidak ada tindakan apa pun dalam batas waktu tambahan (dapat dikonfigurasi, misalnya 60 menit), order **dibatalkan otomatis tanpa kompensasi dan DP dikembalikan penuh**. Gunakan tugas terjadwal yang sudah ada.

### Hal yang Sengaja Dilewati (Jangan Dibangun)
Syarat foto bukti, jejak chat sebagai syarat klaim, mekanisme bantahan Customer, sengketa, perpanjangan waktu, dan penghitung pelanggaran. Fitur ini ditunda sampai panel Admin tersedia. Catat keterbatasan ini di laporan: **tanpa lapisan tersebut, kejujuran klaim hanya dijaga oleh radius lokasi dan waktu tunggu, dan lokasi dapat dipalsukan.**

### Tampilan
- **Customer:** spanduk menonjol saat Mitra tiba dengan **hitung mundur**, penjelasan konsekuensi (**nominal kompensasi bila order DP**, tanpa kompensasi bila tunai), tombol **"Saya sudah di lokasi"**, dan tombol chat. Setelah klaim: hasil yang jelas (dibatalkan, rincian kompensasi dan sisa DP yang dikembalikan).
- **Mitra:** hitung mundur, tombol "Mulai Pekerjaan", tombol klaim yang terkunci dengan keterangan kapan aktif, **nominal kompensasi yang akan diterima**, dan **peringatan** bahwa klaim yang tidak benar dapat dikenai sanksi. Setelah klaim: hasil dan rincian kompensasi yang masuk saldo.
- Status baru tampil di tab **"Dalam perjalanan"** pada riwayat kedua sisi dengan label jelas ("Mitra sudah tiba"). Perbarui semua tempat yang bergantung pada daftar status (tab, lencana, filter, tugas terjadwal, dan notifikasi).
- Tampilkan **informasi kompensasi** di halaman order dan **perbarui syarat dan ketentuan** (tambah ketentuan waktu tunggu dan kompensasi, naikkan versi, catat bahwa isinya rancangan yang perlu ditinjau ahli hukum).
- Notifikasi realtime untuk: Mitra tiba, Customer sudah di lokasi, dan klaim diproses. Payload tidak memuat data sensitif.

### Konfigurasi
Simpan di pengaturan aplikasi yang sudah ada: radius, waktu tunggu, persentase kompensasi, dan batas waktu tambahan. Sediakan **nilai kecil untuk pengujian cepat** dan jelaskan cara mengubahnya di laporan.

---

## 5. Data Dummy dan Pengujian

**Seeder (tanpa merusak data yang ada, data rekaan):**
- Mitra dengan beragam jenis entri buku besar (pemasukan order, komisi, penarikan berhasil dan gagal) agar halaman saldo terisi dan konsisten.
- Customer dengan alamat dan titik lokasi lengkap di profil, dan satu dengan alamat tidak lengkap.
- Order pada kondisi: dalam perjalanan, **Mitra tiba dengan hitung mundur berjalan**, **hitung mundur habis dan siap klaim**, **klaim DP selesai dengan kompensasi**, dan **klaim tunai tanpa kompensasi**.

**Pengujian minimal:**
- **Saldo:** tiga halaman dan detail menampilkan data yang benar, filter dan pencarian bekerja, total sama dengan buku besar, dan Mitra tidak melihat transaksi Mitra lain.
- **Alamat:** halaman order tanpa formulir alamat, pratinjau dari profil, alamat tidak lengkap memblokir order, alamat dari frontend diabaikan, ETA memakai koordinat profil, dan order lama tidak berubah saat profil diperbarui.
- **Kompensasi:** tiba ditolak di luar radius dan berhasil di dalam radius. Klaim terkunci sebelum waktu habis, terblokir bila Customer menyatakan sudah di lokasi, dan ditolak bila Mitra sudah menjauh. Klaim order DP memberi kompensasi ke saldo dan mengembalikan sisa DP (tanpa dobel), klaim order tunai dibatalkan tanpa kompensasi, dan tanpa tindakan order dibatalkan otomatis dengan DP kembali penuh.
- **Regresi:** alur normal terima, tiba, mulai, selesai dengan bukti foto, pembayaran DP, pembatalan, penolakan, penarikan, chat, dan webhook **tetap berfungsi**. Tidak ada error di console browser maupun log Laravel.

---

## 6. Laporan dan Checklist

**Perbarui laporan penyempurnaan** (ubah status poin 2, 3, dan 6 serta tambahkan penjelasan, tanpa menghapus isi lama). Isinya singkat dan jujur: status tiap tahap dan hash commit, daftar file baru dan yang diubah beserta alasannya, keputusan desain (misalnya perlakuan komisi atas kompensasi dan keputusan ubah alamat saat order aktif), nilai konfigurasi dan cara mengubahnya, hasil pengujian dan regresi, serta keterbatasan. **Jangan menyertakan rahasia atau data pribadi asli.**

**Checklist:**
- [ ] Semua instruksi, laporan sebelumnya, dan kode yang ada sudah dibaca dan dipakai ulang.
- [ ] **Poin 6:** saldo Mitra memiliki Ringkasan, Dana Masuk, Dana Keluar, dan detail transaksi yang rinci, konsisten dengan buku besar, dengan filter, pencarian, dan pagination.
- [ ] **Poin 2:** alamat order dari profil sebagai snapshot, formulir alamat di order dihapus, pratinjau dan tautan ke profil ada, alamat tidak lengkap memblokir order, dan ETA memakai koordinat profil di server.
- [ ] **Poin 3:** status "Mitra tiba di lokasi", cek radius, hitung mundur, klaim setelah waktu habis, kompensasi DP ke saldo Mitra, pengembalian sisa DP, kasus tunai tanpa kompensasi, dan pembatalan otomatis tanpa tindakan berjalan serta idempoten.
- [ ] Syarat dan ketentuan diperbarui dengan versi baru, dan informasi kompensasi tampil di halaman order.
- [ ] Fitur lain tidak terganggu, seeder berjalan tanpa error, dan tidak ada error di console browser maupun log Laravel.
- [ ] Setiap tahap di-commit terpisah, tanpa push atau merge ke `main`.
- [ ] Laporan penyempurnaan sudah diperbarui.