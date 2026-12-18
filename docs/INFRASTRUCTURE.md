# Infrastruktur dan deployment

Dokumen ini merangkum runtime yang dideklarasikan repository dan alur deployment produksi yang tertulis. Parameter rahasia tidak dicantumkan.

## Runtime dan komponen

| Komponen | Versi atau konfigurasi yang terverifikasi |
|---|---|
| PHP | `^8.3` dari `backend/composer.json`. |
| Laravel | `^13.17`. |
| Node.js | Versi minimum tidak dipatok pada manifest frontend. |
| React | `^19.3.1`. |
| Vite | `^8.4.0`. |
| Database produksi | MySQL sesuai konfigurasi dan panduan project. `backend/.env.example` menyediakan SQLite sebagai default awal. |
| Cache, queue, session | Mengikuti driver environment Laravel. Contoh konfigurasi memakai database untuk cache, queue, dan session. |
| Realtime | Laravel Echo, Pusher JS, dan Pusher PHP Server. |

Tidak ditemukan Docker Compose atau Dockerfile pada file project yang ditinjau. Penggunaan Redis, Memcached, atau object storage bersifat konfigurasi opsional, bukan prasyarat yang dapat dipastikan aktif.

## Konfigurasi environment

`backend/.env.example` memuat nilai contoh/default, bukan kredensial produksi. Atur nilai aktual di environment server dan jangan memasukkannya ke Git. Tabel pertama mencantumkan variabel contoh backend; konfigurasi frontend produksi dan variabel integrasi tambahan dicatat terpisah.

| Variabel atau kelompok | Fungsi |
|---|---|
| `APP_ENV`, `APP_KEY`, `APP_DEBUG`, `APP_URL` | Mode, enkripsi aplikasi, debug, dan URL backend. |
| `DB_CONNECTION`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` | Koneksi database. File contoh saat ini mengaktifkan SQLite dan mengomentari konfigurasi MySQL. |
| `SESSION_DRIVER`, `SESSION_LIFETIME`, `SESSION_DOMAIN` | Penyimpanan dan cakupan sesi. |
| `CACHE_STORE`, `QUEUE_CONNECTION` | Driver cache dan queue. |
| `BROADCAST_CONNECTION` | Driver broadcast. |
| `FILESYSTEM_DISK` | Disk penyimpanan file Laravel. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | Login Google dan callback OAuth. |
| `VITE_APP_NAME` | Nama aplikasi yang diteruskan ke frontend dari environment backend. |

Konfigurasi frontend produksi menggunakan `VITE_API_URL` dari `frontend/.env.production`. Vite menanam nilainya pada hasil build.

Konfigurasi Xendit dibaca dari `XENDIT_SECRET_KEY`, `XENDIT_CALLBACK_TOKEN`, `XENDIT_BASE_URL`, `FRONTEND_URL`, dan opsi timeout/expiry/minimum DP pada `backend/config/xendit.php`. Variabel tersebut belum tercantum di `backend/.env.example`; gunakan [panduan deploy produksi](../DEPLOY-PRODUCTION.md) dan konfigurasi aplikasi saat menyiapkan server. Jangan menaruh nilainya di dokumentasi.

## Build dan deploy

Server produksi melayani React dan API Laravel pada origin `https://qiw.biz.id`. Document root web server mengarah ke `backend/public/`; request file statis dilayani langsung dan route lainnya diteruskan ke `backend/public/index.php`.

Build frontend produksi:

```bash
cd frontend
npm ci
npm run build
cp -a dist/. ../backend/public/
```

`frontend/.env.production` mengatur `VITE_API_URL` untuk build produksi. Vite memasukkan variabel tersebut ke bundle; mengubah environment backend saja tidak mengganti URL yang tertanam pada JavaScript. File `frontend/.env.local` digunakan untuk konfigurasi lokal dan tidak boleh menjadi sumber URL ngrok untuk build produksi.

Setelah environment backend siap:

```bash
cd backend
php artisan migrate --force
php artisan config:cache
php artisan route:cache
php artisan view:cache
```

Seeder produksi tidak boleh dijalankan tanpa menilai dampaknya pada data yang sudah ada. Instruksi rinci domain, callback Google, dan webhook Xendit ada di `DEPLOY-PRODUCTION.md`.

## Scheduler dan penyimpanan

`backend/routes/console.php` menjadwalkan expire pembayaran, expire respons Mitra, auto-complete pesanan tertentu, retry refund, dan rekonsiliasi pembayaran. Server perlu menjalankan `php artisan schedule:run` setiap menit melalui cron. Detail direktori media dan disk aktif bergantung pada environment server dan tidak dapat dipastikan hanya dari repository.

## Lihat juga

- [Pengembangan](./DEVELOPMENT.md) untuk menjalankan aplikasi lokal.
- [Autentikasi](./AUTHENTICATION.md) untuk konfigurasi login.
- [Frontend](./FRONTEND.md) untuk variabel build dan routing.
- [Panduan deploy produksi](../DEPLOY-PRODUCTION.md) untuk instruksi deployment lengkap.

Diverifikasi terhadap commit: 8dbc80c
