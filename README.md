# QIW

<p align="center">
  <img src="frontend/public/logo.png" alt="Logo QIW" width="160" />
</p>

QIW adalah platform pemesanan layanan harian yang menghubungkan pelanggan dengan Mitra terverifikasi. Aplikasi menyediakan katalog layanan, pemesanan dan pembayaran, chat, perjalanan pesanan, ulasan, serta dashboard operasional untuk Mitra dan Admin.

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
└── SECURITY_AUDIT_REPORT.md # Laporan audit keamanan
```

## Teknologi

- **Bahasa dan database:** PHP `^8.3`, JavaScript (ES modules), MySQL
- **Backend:** Laravel `^13.17` sebagai framework aplikasi dan API; Laravel Sanctum `^4.5` untuk autentikasi API; Laravel Tinker `^3.0`
- **Frontend:** React `^19.3.1` untuk UI, React Router `^7.18.7` untuk routing, Vite `^8.4.0` untuk development dan build, Tailwind CSS `^3.4.1` untuk styling
- **Library frontend:** Axios untuk HTTP, Laravel Echo dan Pusher JS untuk realtime, Leaflet untuk peta, Motion untuk animasi, Lucide React untuk ikon
- **Realtime backend:** Pusher PHP Server `^7.3`, terhubung ke Laravel Echo di frontend
- **Layanan eksternal:** Xendit untuk pembayaran, Google OAuth untuk login Google
- **Pengujian dan tooling:** PHPUnit `^12.5.12`, Laravel Pint, ESLint, PostCSS, Autoprefixer, dan Vite React plugin

## Database

MySQL adalah database aplikasi. Skema dikelola melalui Laravel migrations di `backend/database/migrations/`; seeder untuk data awal tersedia di `backend/database/seeders/`. Data utama mencakup akun dan peran, profil Mitra, kategori dan layanan, pesanan dan pembayaran, saldo dan penarikan, ulasan, percakapan, notifikasi, serta audit Admin. Kredensial database disimpan di environment backend, bukan di repository.

## Akun Dummy Seeder

Menjalankan `php artisan db:seed` menggunakan `DatabaseSeeder` membuat akun pengembangan berikut:

| Peran | Nama | Email | Password |
|---|---|---|---|
| Admin | Admin QIW | `admin@qiw.test` | `password` |
| Mitra | Slamet Riyadi | `slamet@qiw.test` | `password` |
| Mitra | Dewi Lestari | `dewi@qiw.test` | `password` |

Saat ini `DatabaseSeeder` tidak membuat akun Customer. `ChatSeeder` dapat mengisi percakapan jika akun Customer yang dirujuknya sudah tersedia, tetapi akun tersebut bukan dibuat oleh seeder utama.

> **Penting:** akun dan password ini hanya untuk pengembangan lokal. Jangan jalankan seeder dummy pada database produksi dan jangan gunakan kredensial tersebut pada server publik.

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
