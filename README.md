# QIW - Qualified Instant Workers

<p align="center">
  <img src="frontend/public/logo.png" alt="Logo QIW" width="160" />
</p>

Qualified Instant Workers (QIW) adalah platform pemesanan layanan harian yang menghubungkan pelanggan dengan Mitra terverifikasi, mulai dari kuli bangunan, supir, dan servis elektronik hingga layanan kesehatan serta teknologi dan manufaktur. Pelanggan dapat mencari layanan terdekat dengan tarif yang jelas di awal, memesan dengan pembayaran tunai atau uang muka 40% lewat payment gateway, berkomunikasi lewat chat realtime tanpa membagikan nomor pribadi, memantau perjalanan pesanan hingga selesai dengan bukti foto, lalu memberi rating dan ulasan. Setiap Mitra melewati verifikasi identitas dan keahlian oleh Admin sesuai tingkat risiko pekerjaannya, dan tersedia dashboard operasional untuk Mitra dan Admin, sehingga pelanggan mendapat jasa yang cepat, transparan, dan aman, sedangkan pekerja sektor informal mendapat akses ke pelanggan secara digital.

## Struktur Proyek

```text
.
├── backend/
│   ├── app/                 # Controller, model, resource, service, dan aturan bisnis Laravel
│   ├── database/
│   │   ├── migrations/      # Definisi dan perubahan skema database
│   │   └── seeders/         # Data awal
│   ├── routes/              # Route API dan web/fallback SPA
│   ├── tests/               # Pengujian backend
│   └── public/              # Document root, file publik, dan hasil build frontend
├── frontend/
│   ├── public/              # Aset statis, ikon, manifest, dan logo
│   └── src/
│       ├── auth/            # Login dan pendaftaran
│       ├── customer/        # Beranda, katalog, detail layanan, pesanan, dan chat
│       ├── features/        # Modul auth, katalog, order, profile, admin, dan lainnya
│       ├── partner/         # Dashboard dan fitur Mitra
│       └── pages/           # Landing page
├── DEPLOY-PRODUCTION.md     # Panduan deploy qiw.biz.id
```

## Teknologi

- **Bahasa dan database:** PHP `^8.3`, JavaScript (ES modules), MySQL
- **Backend:** Laravel `^13.17` sebagai framework aplikasi dan API; Laravel Sanctum `^4.5` untuk autentikasi API; Laravel Tinker `^3.0`
- **Frontend:** React `^19.3.1` untuk UI, React Router `^7.18.7` untuk routing, Vite `^8.4.0` untuk development dan build, Tailwind CSS `^3.4.1` untuk styling
- **Library frontend:** Axios untuk HTTP, Laravel Echo dan Pusher JS untuk realtime, Leaflet untuk peta, Motion untuk animasi, Lucide React untuk ikon
- **Realtime backend:** Pusher PHP Server `^7.3`, terhubung ke Laravel Echo di frontend
- **Layanan eksternal:** Xendit untuk pembayaran, Google OAuth untuk login Google
- **Pengujian dan tooling:** PHPUnit `^12.5.12`, Laravel Pint, ESLint, PostCSS, Autoprefixer, dan Vite React plugin

## Fitur dan Alur Penggunaan per Peran

### Pengunjung

- Membuka landing page QIW, masuk, atau mendaftar sebagai Customer maupun Mitra.
- Membuka tautan publik `/layanan/{slug}` untuk melihat detail layanan yang aktif dan membagikannya. Pemesanan dan chat memerlukan akun Customer.
- Login tersedia dengan email atau username dan password, serta Google OAuth.

### Customer

Fitur Customer tersedia setelah login. Area utamanya ada di `/beranda`.

- **Jelajah layanan:** melihat rekomendasi di beranda, membuka katalog, mencari layanan, menggunakan filter, dan melihat detail Mitra, tarif, durasi awal, foto, serta ulasan.
- **Pemesanan dan pembayaran:** membuat pesanan dengan pembayaran tunai atau DP 40% melalui Xendit. DP tersedia untuk total pesanan minimal Rp50.000 secara default. Untuk DP, sisa 60% dibayar tunai kepada Mitra setelah pekerjaan selesai.
- **Chat realtime:** berdiskusi dengan Mitra melalui aplikasi tanpa perlu membagikan nomor pribadi.
- **Pesanan dan durasi:** melihat status serta rincian pesanan, mengonfirmasi Mitra telah tiba, lalu menyetujui atau menolak permintaan tambahan durasi/biaya dari Mitra. Pekerjaan belum dimulai sampai keputusan durasi diberikan; jika tambahan ditolak atau kedaluwarsa, durasi awal tetap berlaku.
- **Bukti pekerjaan:** mengunggah minimal tiga foto saat pekerjaan berlangsung. Konfirmasi selesai baru dapat dilakukan setelah bukti Customer dan foto konfirmasi Mitra tersedia.
- **Ulasan dan profil:** memberi ulasan pada pesanan yang memenuhi syarat, melihat riwayat ulasan, dan mengelola profil serta alamat.

Alur singkat: daftar atau login → pilih layanan → buat pesanan dan pilih metode pembayaran → pantau chat/perjalanan pesanan → putuskan permintaan durasi tambahan bila ada → unggah bukti foto → beri ulasan setelah pesanan selesai.

### Mitra

Area Mitra tersedia di `/partner`. Akun baru perlu melewati pemeriksaan Admin sebelum dapat memakai dashboard operasional.

- **Pendaftaran dan verifikasi:** mengisi jenis layanan, akun, identitas, domisili, pertanyaan fisik sesuai pekerjaan, serta mengunggah dokumen/foto/video yang diminta. Mitra dapat melihat status dan keputusan pendaftaran.
- **Kelola layanan:** membuat, mengubah, menayangkan atau menonaktifkan layanan; mengatur deskripsi, harga dan durasi awal; serta mengelola foto dan video layanan.
- **Chat dan pesanan:** berkomunikasi realtime, melihat pesanan, dan menjalankan tahap perjalanan pesanan termasuk konfirmasi kedatangan.
- **Durasi pekerjaan:** saat Customer sudah mengonfirmasi kedatangan, memilih durasi awal atau meminta tambahan durasi/biaya. Pekerjaan hanya dapat dimulai setelah Customer memberi keputusan.
- **Penyelesaian pekerjaan:** mengunggah foto konfirmasi Mitra. Tombol konfirmasi selesai baru aktif setelah Customer mengunggah minimal tiga foto bukti dan Mitra mengunggah foto konfirmasi.
- **Saldo dan penarikan:** melihat saldo/riwayat transaksi, mengelola rekening, dan mengajukan penarikan. Admin meninjau permintaan; transfer dilakukan manual oleh Admin melalui Xendit, lalu dicatat selesai di aplikasi.
- **Ulasan dan profil:** melihat ulasan Customer dan membuat, mengubah, atau menghapus balasan ulasan; mengelola informasi profil dan mengajukan perubahan alamat bila diperlukan.

Alur singkat: daftar sebagai Mitra → lengkapi verifikasi → tunggu persetujuan Admin → buat layanan → tangani chat dan pesanan → sepakati durasi dengan Customer → unggah bukti → pantau saldo dan ulasan.

### Admin

Panel Admin tersedia di `/admin` dan hanya untuk akun Admin internal.

- **Dashboard:** memantau ringkasan Mitra aktif, pesanan, refund manual, dan pengajuan penarikan. Indikator antrean diperbarui berkala dan melalui realtime.
- **Verifikasi Mitra:** meninjau berkas pendaftaran, menyetujui atau menolak pendaftar, serta meninjau bukti tambahan.
- **Perubahan alamat:** meninjau dan memutuskan pengajuan perubahan alamat Mitra.
- **Kelola pengguna:** mencari akun Customer/Mitra, melihat detail, menangguhkan akun, atau mengaktifkannya kembali.
- **Pemantauan order:** meninjau daftar dan rincian pesanan beserta pembayaran, status, dan refund terkait.
- **Refund manual:** meninjau permintaan refund, menyetujui atau menolak dengan alasan, lalu mencatat penyelesaian setelah dana diproses melalui Xendit atau transfer bank.
- **Penarikan Mitra:** meninjau detail rekening, menyetujui atau menolak pengajuan, melakukan transfer manual melalui Xendit, kemudian mencatat referensi transaksi sebagai selesai.
- **Pengaturan dan audit:** mengubah parameter operasional yang tersedia dan melihat jejak audit tindakan Admin.

Alur singkat: login sebagai Admin → tinjau antrean verifikasi/refund/penarikan → lakukan keputusan atau proses manual yang diperlukan → pantau hasilnya melalui dashboard, order, dan jejak audit.

## Database

MySQL adalah database aplikasi. Skema dikelola melalui Laravel migrations di `backend/database/migrations/`; seeder untuk data awal tersedia di `backend/database/seeders/`. Data utama mencakup akun dan peran, profil Mitra, kategori dan layanan, pesanan dan pembayaran, saldo dan penarikan, ulasan, percakapan, notifikasi, serta audit Admin. Kredensial database disimpan di environment backend, bukan di repository.

## Akun Dummy Seeder

Menjalankan `php artisan db:seed` menggunakan `DatabaseSeeder` membuat akun pengembangan berikut:

| Peran | Nama | Email | Password |
|---|---|---|---|
| Admin | Admin QIW | `admin@qiw.test` | `password` |
| Mitra | Slamet Riyadi | `slamet@qiw.test` | `password` |
| Mitra | Dewi Lestari | `dewi@qiw.test` | `password` |

`DatabaseSeeder` juga menyiapkan kategori/jenis layanan dan pertanyaan pendaftaran Mitra sebagai data referensi yang dibutuhkan aplikasi. Seeder utama tidak membuat akun Customer, percakapan, ulasan dummy, saldo, atau penarikan.

## Menjalankan Secara Lokal

1. Siapkan PHP dan Composer, Node.js dan npm, serta MySQL.
2. Salin `backend/.env.example` menjadi `backend/.env`, lalu isi konfigurasi database dan layanan eksternal.
3. Instal dependensi backend dan inisialisasi database:

   ```bash
   cd backend
   composer install
   php artisan key:generate
   php artisan migrate --seed
   ```

4. Instal dependensi frontend dan jalankan Vite:

   ```bash
   cd frontend
   npm install
   npm run dev
   ```

Untuk deployment produksi, gunakan [DEPLOY-PRODUCTION.md](./DEPLOY-PRODUCTION.md). Build frontend produksi disalin ke `backend/public/` agar Laravel melayani SPA dan API pada origin `qiw.biz.id` yang sama.
