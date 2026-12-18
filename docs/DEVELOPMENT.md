# Pengembangan lokal

Project memiliki backend Laravel dan frontend Vite yang berjalan terpisah saat development. Backend menyediakan API di port `8000`; server frontend menggunakan port `5173` dan meneruskan request API melalui proxy Vite.

## Prasyarat

- PHP `^8.3` dan Composer.
- Node.js dan npm yang kompatibel dengan versi Vite pada `frontend/package.json`.
- MySQL untuk menjalankan aplikasi dengan konfigurasi database project. PHPUnit mengatur SQLite in-memory untuk test.

## Menyiapkan backend

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
```

Isi konfigurasi database dan integrasi yang diperlukan pada environment lokal. Setelah database siap:

```bash
php artisan migrate --seed
php artisan serve --port=8000
```

`DatabaseSeeder` membuat data katalog/pertanyaan, satu akun Admin, dua akun Mitra, dan layanan milik Mitra. Seeder tidak membuat data dummy Customer, pesanan, chat, ulasan, saldo, atau penarikan.

## Menyiapkan frontend

```bash
cd frontend
npm ci
npm run dev
```

Secara default proxy Vite menggunakan `http://localhost:8000`. Jika backend berjalan di host lain, atur `VITE_BACKEND_URL` pada environment frontend. Jangan gunakan environment produksi atau URL ngrok untuk development tanpa kebutuhan khusus.

## Perintah rutin

| Perintah | Fungsi |
|---|---|
| `php artisan migrate` | Menjalankan migrasi database. |
| `php artisan db:seed` | Menjalankan seeder utama untuk data awal. |
| `php artisan test` | Menjalankan tes backend. |
| `npm run dev` | Menjalankan server development Vite. |
| `npm run build` | Membuat build frontend produksi. |
| `npm run lint` | Menjalankan ESLint frontend. |

Untuk produksi, build dibuat dengan environment `production` dan hasil `frontend/dist/` disalin ke `backend/public/`. Lihat [panduan deploy](../DEPLOY-PRODUCTION.md).

## Akun seeder

| Peran | Email | Password pengembangan |
|---|---|---|
| Admin | `admin@qiw.test` | `password` |
| Mitra | `slamet@qiw.test` | `password` |
| Mitra | `dewi@qiw.test` | `password` |

Jangan gunakan kredensial seeder pada lingkungan produksi.

## Lihat juga

- [Testing](./TESTING.md) untuk pengujian.
- [Database](./DATABASE.md) untuk migrasi dan seeder.
- [Infrastruktur](./INFRASTRUCTURE.md) untuk konfigurasi dan deployment.

Diverifikasi terhadap commit: 8dbc80c
