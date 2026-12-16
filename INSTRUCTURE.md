# INSTRUCTURE.md — Perbaikan Lanjutan QIW (15 Butir)

Instruksi untuk AI Agent agar menyelesaikan **15 butir perbaikan** berikut pada platform QIW. Semua fitur dasar sudah ada. Kerjakan hanya butir yang tercantum dan **jangan mengubah fitur lain**.

> **Hemat token:** baca hanya file yang relevan, ubah seperlunya, jangan refaktor atau menulis ulang file besar tanpa alasan.

---

## 0. Aturan Wajib

1. Baca `STYLE.md`, `STRUCTURE.md`, folder `.agents/`, dan laporan sebelumnya (`REPORT.md`, `API.md`, `XENDIT.md`). Pelajari kode yang sudah ada lalu pakai ulang komponen dan pola yang ada.
2. Tampilan wajib mengikuti `STYLE.md`. **Tanpa error** di console browser maupun log Laravel.
3. **Untuk setiap bug, reproduksi dulu dan cari akar masalah sebenarnya** (backend dan frontend), jangan menambal gejala. Catat temuannya.
4. Aturan lama tetap berlaku (validasi di backend, data sensitif tetap privat, secret tidak bocor, seeder **tidak membuat pesanan**).
5. **Git:** commit terpisah per tahap setelah lolos uji. **Jangan push atau merge ke `main` kecuali diminta.** Tanpa force push dan tanpa rahasia dalam commit.
6. Setelah selesai, tulis **hasil akhir di `REPORT.md`** (bagian 5).

### Tahapan
| Tahap | Butir |
|---|---|
| 1 | Bug dan fondasi: 3, 5, 6, 4, 12, 11, 7, 9, 10 |
| 2 | Kategori dan Admin: 1, 2, 13, 14, 15 |
| 3 | Ubah alamat Mitra dengan persetujuan Admin: 8 |

Bila waktu tidak cukup, selesaikan sesuai urutan tahap dan laporkan butir yang ditunda dengan jujur.

---

## 1. Tahap 1 — Bug dan Fondasi

### Butir 3 — Preview Berkas di Step Kirim Register
- Pada langkah "Kirim/Tinjau" register Mitra, ringkasan berkas menampilkan **"belum ada berkas"** padahal berkas sudah diunggah. **Cari akar masalahnya** (misalnya langkah ringkasan membaca state berbeda dari langkah unggah, data berkas dari server tidak dimuat ulang, atau nama kunci data tidak cocok).
- Ringkasan harus membaca dari **satu sumber data yang sama** dengan langkah unggah dan menampilkan **daftar berkas per jenis dengan pratinjau (thumbnail atau nama), jumlah, dan status terpenuhi atau belum** terhadap syarat tingkatnya.
- Harus tetap benar saat pengguna **kembali ke langkah sebelumnya, memuat ulang halaman (draft dilanjutkan)**, dan pada alur **ajukan ulang setelah ditolak**.

### Butir 5 — Penyimpanan Foto dan Foto Layanan
**Aturan lokasi penyimpanan (berlaku untuk semua foto):**
- **Privat** (tidak bisa diakses publik, disajikan lewat endpoint terautentikasi): **foto KTP, foto profil Mitra dan Customer**, serta berkas sensitif lain (selfie verifikasi, sertifikasi). Simpan di `backend/storage/app/private/assets/...` (subfolder per jenis berkas).
- **Publik** (boleh diakses langsung): **foto layanan (katalog) dan foto bukti pekerjaan Mitra**. Simpan di **`backend/public/...`** (subfolder per jenis) **sehingga tidak membutuhkan symlink `storage:link`**. Hapus ketergantungan pada symlink untuk foto-foto ini.
- **Foto bukti pelaksanaan order** (foto Customer saat Mitra bekerja, foto Customer dari Mitra, dan foto klaim) berisi orang dan rumah Customer, jadi **tetap privat** di lokasi privat. Admin melihatnya lewat endpoint terautentikasi. Video bukti Mitra tetap seperti sekarang.
- Untuk berkas publik: **nama file acak, hanya gambar yang sudah divalidasi dan dikonversi** (WebP), ukuran maksimal 2 MB, tidak boleh ada eksekusi skrip pada folder unggahan. URL publik dibentuk dari konfigurasi aplikasi dan **dapat dimuat frontend di lingkungan ngrok dan satu situs** (periksa proksi atau alamat dasar).

**Perbaikan di halaman buat layanan Mitra:**
- **Akar masalah:** foto layanan sepertinya gagal tersimpan. Reproduksi dan temukan penyebabnya (konfigurasi penyimpanan, pengiriman multipart, pemrosesan gambar, atau path), lalu perbaiki.
- **Pratinjau foto** langsung saat dipilih (sebelum dikirim) dan setelah tersimpan.
- Mitra dapat **memilih dan mengunggah banyak foto sekaligus sebelum submit**, dengan **thumbnail, hapus per foto, penghitung, validasi real-time** (tipe, ukuran, batas jumlah maksimum yang wajar), dan **foto sampul** (foto pertama, urutan dapat diubah bila mudah). Pada ubah layanan: tampilkan foto yang sudah ada, tambah, dan hapus.
- **Data lama:** pindahkan berkas yang sudah ada ke lokasi baru dan perbarui path di database lewat satu perintah atau migrasi. Bila tidak memungkinkan, **path lama yang rusak tidak boleh membuat halaman error** (tampilkan gambar cadangan) dan catat di laporan.
- **Uji menyeluruh** untuk setiap jenis foto (KTP, profil Mitra dan Customer, layanan, bukti kerja): unggah, tersimpan di lokasi yang benar, tampil benar, dan hak akses benar.

### Butir 6 — Layanan Baru Otomatis Tayang
- Layanan yang baru dibuat Mitra **langsung berstatus tayang (aktif) secara bawaan** dan **muncul di katalog** tanpa langkah publikasi tambahan. Mitra tetap bisa menonaktifkannya. Syarat lama tetap berlaku (hanya Mitra berstatus disetujui yang dapat membuat layanan).

### Butir 4 — Hapus Pilihan Jenis Layanan di Buat Layanan
- Pada form buat dan ubah layanan Mitra, **hapus pilihan jenis atau kategori layanan**. Jenis layanan **otomatis memakai jenis yang didaftarkan Mitra saat register** dan ditampilkan sebagai keterangan hanya-baca.
- **Backend menentukan jenisnya dari data Mitra** dan **mengabaikan** nilai jenis dari frontend.

### Butir 12 — Pesan Validasi Form yang Sesuai
- **Pesan validasi per kolom hilang. Kembalikan di semua form** (login, register Customer dan Mitra, profil, buat layanan, checkout, ulasan, dan lainnya): pesan error tampil **di bawah kolom yang salah**, kolom ditandai, kesalahan validasi dari API (422) **dipetakan ke kolom yang benar**, dan fokus pindah ke kolom bermasalah pertama saat kirim.
- **Pada login: gagal kredensial tetap memakai satu pesan umum yang tampil sebagai peringatan pada form** dan menandai kolom email dan password. **Jangan menyebut mana yang salah** (email atau password), karena itu membocorkan apakah email terdaftar. Yang dipulihkan untuk login: kolom kosong, format email salah, dan kesalahan lain yang bersifat validasi, masing-masing dengan pesan per kolom.

### Butir 11 — Notifikasi Tampil sebagai Modal (Mitra dan Customer)
- **Sisi Customer: notifikasi saat ini tidak bisa dibuka. Cari akar masalahnya dan perbaiki.**
- Di **kedua sisi**, mengeklik notifikasi **membuka modal detail** (judul, isi, waktu, ringkasan pesanan terkait, dan tombol tindakan seperti "Lihat pesanan"), menandainya terbaca, dan memperbarui badge. Modal aksesibel (tutup dengan tombol, ESC, atau klik di luar, serta fokus terjaga). Pakai komponen modal yang sudah ada.

### Butir 7 dan 9 — Indikator Angka Pesanan Realtime
- Tambahkan **badge angka di atas ikon tab "Pesanan" pada navigasi Mitra** (belum ada), dan **jadikan badge di tab "Pesanan" Customer realtime**.
- **Definisi angka:** Mitra = jumlah pesanan baru yang menunggu konfirmasi. Customer = tetap sesuai definisi yang berlaku sekarang. Jelaskan definisi akhirnya di laporan.
- **Realtime:** angka berubah **tanpa memuat ulang halaman** saat ada pesanan baru, perubahan status, atau tindakan dari tab atau perangkat lain, memakai infrastruktur realtime yang ada. Ambil nilai awal saat aplikasi dibuka dan **sinkronkan ulang saat koneksi tersambung kembali**. Payload tidak memuat data sensitif.

### Butir 10 — Hapus Tab "Cari" dari Navigasi
- **Hapus menu "Cari" dari bilah atas maupun bilah bawah.** Pastikan tata letak navigasi yang tersisa tetap rapi dan seimbang, tidak ada tautan mati, dan **halaman pencarian tetap dapat dibuka** dari tempat lain (misalnya kolom pencarian di beranda).

---

## 2. Tahap 2 — Kategori dan Panel Admin

### Butir 1 — Ganti "Teknologi dan Pemrograman" Menjadi "Teknologi dan Manufaktur"
- Ubah nama jenis layanan ini di **seluruh aplikasi**: data jenis layanan (lewat migrasi data agar relasi tetap utuh, bukan hanya seeder), pilihan register Mitra, filter dan tampilan katalog, landing page, syarat dan ketentuan, teks bantuan, serta dokumen konfigurasi syarat per tingkat. Perhatikan **slug** bila dipakai dan jaga agar tautan yang ada tidak rusak.
- Tinjau data dummy yang ada di bawah jenis ini. Sesuaikan contoh layanan yang jelas tidak cocok lagi dengan "manufaktur" (misalnya perakitan, fabrikasi, servis CCTV, handphone, dan laptop), tanpa merusak data yang valid.

### Butir 2 — Hapus Jenis "Manajemen dan Akuntansi"
- **Hapus jenis ini dari seluruh aplikasi** (pilihan register, katalog, filter, landing page, syarat dan ketentuan, konfigurasi, dan seeder). Tingkat Tinggi kini **memiliki 2 jenis**.
- **Tangani data yang sudah terkait dengan aman:** jangan menghapus berantai pesanan, ulasan, atau transaksi. Nonaktifkan atau sembunyikan jenis ini dan bersihkan **data dummy** yang hanya bergantung padanya lewat seeder. Jelaskan penanganannya di laporan.

### Butir 13 — Perbaiki UX Sidebar Admin
- **Fitur "Pengaturan Sistem" di sisi Admin TIDAK dihapus.** Biarkan menu, halaman, rute, dan endpoint-nya apa adanya, dan pastikan tetap berfungsi setelah perubahan sidebar.
- **Perbaiki sidebar Admin:** saat konten digulir, **sidebar tetap diam** (tetap di tempat, dengan gulir sendiri bila menunya panjang). Hanya area konten yang bergulir. Berlaku di desktop, dan di layar kecil menu tetap nyaman dipakai. Periksa juga bilah atas Admin tetap terlihat bila sesuai.

### Butir 14 — Foto Bukti di Modal Detail Pemantauan Order (Admin)
- Pada **modal detail pemantauan order**, tampilkan **foto bukti dari Customer dan dari Mitra** (foto bukti pelaksanaan, foto Customer dari Mitra, dan foto klaim bila ada), **dikelompokkan dan diberi label** siapa yang mengunggah beserta waktunya, dengan **pratinjau dan lightbox**. Bila kosong, tampilkan "Belum ada foto bukti".
- Foto privat dimuat lewat **endpoint terautentikasi khusus Admin**. Pastikan hanya Admin yang dapat mengaksesnya dan tidak ada foto yang bocor ke publik.

### Butir 15 — Konfirmasi Saat Admin Logout
- Saat Admin menekan keluar, tampilkan **dialog konfirmasi** ("Yakin ingin keluar?") dengan tombol Batal dan Keluar. Logout hanya berjalan setelah dikonfirmasi. Gunakan komponen modal yang ada.

---

## 3. Tahap 3 — Butir 8: Ubah Alamat Mitra dengan Persetujuan Admin

**Sisi Mitra (halaman profil):**
- Tambahkan fitur **"Ubah Alamat"** untuk **alamat domisili** (wilayah bertingkat, alamat detail, dan titik koordinat dengan tombol sesuaikan titik). **Alamat KTP tetap terkunci.**
- Pengajuan **tidak langsung berlaku**. Statusnya **menunggu persetujuan Admin**, dan **alamat lama tetap aktif** (termasuk untuk ETA dan katalog) sampai disetujui. **Satu pengajuan menunggu pada satu waktu.** Mitra dapat **membatalkan pengajuan**.
- Tampilkan kartu status pengajuan (alamat yang diajukan, status, dan alasan bila ditolak). Mitra mendapat **notifikasi** atas keputusan Admin.

**Sisi Admin:**
- Halaman daftar **pengajuan ubah alamat** dengan filter status, detail yang membandingkan **alamat lama dan baru** (termasuk peta atau koordinat), serta tombol **Setujui** dan **Tolak (alasan wajib)**, lengkap dengan dialog konfirmasi. Keputusan **tercatat di jejak audit** (bila sudah ada). Aman dari klik ganda dan kondisi balapan.
- Saat disetujui, alamat dan koordinat Mitra diperbarui. **Order yang sedang berjalan tidak berubah** (perkiraan tiba yang sudah tersimpan tidak dihitung ulang).
- Validasi di backend dan otorisasi lewat policy.

---

## 4. Pengujian Minimal

- **Register:** ringkasan berkas benar (juga setelah kembali, muat ulang, dan ajukan ulang).
- **Foto:** setiap jenis foto tersimpan di lokasi benar, foto privat tidak bisa diakses publik, foto layanan dan bukti kerja tampil tanpa symlink, dan path lama tidak membuat error. Buat layanan dengan banyak foto, pratinjau, hapus per foto, dan layanan baru langsung tayang di katalog. Jenis layanan tidak bisa diubah dari frontend.
- **Validasi:** pesan per kolom muncul di semua form, login gagal memakai pesan umum pada form.
- **Notifikasi:** modal terbuka di Mitra dan Customer, status baca dan badge benar.
- **Badge pesanan:** berubah realtime di Mitra dan Customer tanpa muat ulang, dan sinkron setelah koneksi pulih. **Tab Cari hilang** dan navigasi rapi.
- **Kategori:** nama baru tampil di semua tempat, jenis Manajemen dan Akuntansi hilang tanpa merusak data lama.
- **Admin:** menu dan halaman Pengaturan Sistem tetap ada dan berfungsi, sidebar tidak ikut tergulir, foto bukti tampil di modal order, dan konfirmasi logout muncul.
- **Ubah alamat:** pengajuan, persetujuan, penolakan (dengan alasan), pembatalan, dan alamat lama tetap aktif sebelum disetujui.
- **Regresi:** login, katalog, order, pembayaran, chat, ulasan, dan saldo tetap berfungsi. Tanpa error di console browser maupun log Laravel.

---

## 5. Laporan dan Checklist

**`REPORT.md` (wajib, berisi hasil akhir):** tabel status **15 butir** (selesai, sebagian, atau ditunda dengan alasan), hash commit per tahap, **akar masalah** setiap bug (butir 3, 5, 11, 12), daftar file baru dan yang diubah, **lokasi penyimpanan akhir setiap jenis foto** dan penanganan data lama, definisi angka badge, penanganan data untuk jenis layanan yang dihapus, hasil pengujian dan regresi, serta keterbatasan. **Tanpa rahasia atau data pribadi asli.**

**Checklist:**
- [ ] Butir 3: ringkasan berkas register benar dan konsisten.
- [ ] Butir 5: foto privat di penyimpanan privat, foto layanan dan bukti kerja di folder publik tanpa symlink, upload banyak foto dengan pratinjau berfungsi, data lama tertangani.
- [ ] Butir 6 dan 4: layanan baru otomatis tayang dan jenisnya otomatis dari data register.
- [ ] Butir 12 dan 11: validasi per kolom pulih di semua form, dan notifikasi terbuka sebagai modal di kedua sisi.
- [ ] Butir 7, 9, dan 10: badge Mitra dan Customer realtime, tab Cari dihapus.
- [ ] Butir 1 dan 2: nama kategori diganti dan jenis Manajemen dan Akuntansi dihapus tanpa merusak data.
- [ ] Butir 13, 14, dan 15: sidebar Admin tetap diam saat konten digulir (Pengaturan Sistem **tidak dihapus** dan tetap berfungsi), foto bukti di modal order, dan konfirmasi logout Admin.
- [ ] Butir 8: ubah alamat Mitra dengan persetujuan Admin berfungsi.
- [ ] Fitur lain tidak terganggu, tanpa push atau merge ke `main`.
- [ ] `REPORT.md` berisi hasil akhir.