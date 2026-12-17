# Panduan Deploy Produksi QIW

Domain produksi aplikasi adalah **`https://qiw.biz.id`**. Laravel melayani API dan file hasil build React dari origin yang sama, sehingga `api.qiw.biz.id` tidak diperlukan untuk konfigurasi ini.

## Arsitektur

| Komponen | URL |
|---|---|
| Frontend dan backend | `https://qiw.biz.id` |
| API Laravel | `https://qiw.biz.id/api` |
| Login Google callback | `https://qiw.biz.id/api/auth/google/callback` |
| Webhook Xendit | `https://qiw.biz.id/api/xendit/webhook/...` |
| API pembayaran Xendit | `https://api.xendit.co` |

Callback per-invoice dari aplikasi tetap digunakan. Webhook di Xendit Dashboard juga perlu didaftarkan sebagai jalur callback server.

## 1. Backend

Atur `backend/.env` di server:

```dotenv
APP_ENV=production
APP_DEBUG=false
APP_URL=https://qiw.biz.id
FRONTEND_URL=https://qiw.biz.id
SANCTUM_STATEFUL_DOMAINS=qiw.biz.id
SESSION_DOMAIN=.qiw.biz.id
GOOGLE_REDIRECT_URI=https://qiw.biz.id/api/auth/google/callback

DB_HOST=<host-db-produksi>
DB_DATABASE=<nama-db>
DB_USERNAME=<user-db>
DB_PASSWORD=<password-db>

XENDIT_SECRET_KEY=<secret-key-produksi>
XENDIT_CALLBACK_TOKEN=<token-callback-produksi>

MAIL_MAILER=smtp
MAIL_HOST=<smtp-host>
MAIL_PORT=587
MAIL_USERNAME=<email>
MAIL_PASSWORD=<password>
MAIL_FROM_ADDRESS="noreply@qiw.biz.id"
```

Jangan set `XENDIT_BASE_URL` ke domain QIW. Integrasi API pembayaran harus tetap memakai `https://api.xendit.co`. Pastikan juga URL callback Google OAuth di Google Cloud Console sama persis dengan `GOOGLE_REDIRECT_URI`.

Web server harus mengarahkan document root ke `backend/public/`, mendukung HTTPS, dan mengirim semua URL non-file ke `backend/public/index.php`. Pastikan backend dapat menulis ke direktori storage dan cache Laravel.

## 2. Frontend

Build dibuat di `frontend/` dan hasilnya disalin ke `backend/public/`:

```bash
cd frontend
npm ci
npm run build
cp -a dist/. ../backend/public/
```

`frontend/.env.production` menetapkan URL API yang akan ditanam ke bundle frontend produksi. Jangan memakai URL ngrok dari `frontend/.env.local` untuk build produksi. Jika mengatur file tersebut di server/CI, gunakan:

```dotenv
VITE_API_URL=https://qiw.biz.id/api
VITE_PUSHER_APP_KEY=<pusher-key-produksi>
VITE_PUSHER_APP_CLUSTER=<pusher-cluster-produksi>
```

Gunakan variabel Pusher produksi yang sama dengan konfigurasi backend. Setelah mengubah variabel frontend, build ulang dan deploy isi `frontend/dist/` ke `backend/public/`; perubahan `.env` backend saja tidak mengubah URL API yang sudah tertanam di bundle.

## 3. Proxy dan HTTPS

`bootstrap/app.php` sudah mempercayai forwarded headers dari proxy. Atur reverse proxy/load balancer agar mengirim host dan skema HTTPS asli, batasi akses langsung ke backend bila memungkinkan, dan pastikan sertifikat TLS valid untuk `qiw.biz.id`.

## 4. Webhook Xendit

Di Xendit Dashboard, daftarkan callback:

| Event | URL |
|---|---|
| Invoice Paid / Expired | `https://qiw.biz.id/api/xendit/webhook/invoice` |
| Refund | `https://qiw.biz.id/api/xendit/webhook/refund` |

Untuk penarikan, alur aplikasi saat ini adalah transfer manual oleh Admin di Xendit, lalu Admin mencatat transaksi sebagai selesai di QIW. Karena itu, **jangan daftarkan callback payout untuk alur ini**. Opsi seperti `Payouts v2` atau `Remittance Payout succeeded/failed` pada dashboard adalah event payout, bukan event bernama `Disbursement`, dan belum digunakan sebagai callback pada alur manual QIW.

Set `XENDIT_CALLBACK_TOKEN` di backend dan gunakan token callback yang sama untuk webhook invoice/refund yang didaftarkan. Alamat API Xendit tetap `https://api.xendit.co`; bukan `https://qiw.biz.id`.

## 5. Migrasi dan cache

Setelah environment produksi siap, dari direktori `backend/`:

```bash
php artisan migrate --force
php artisan config:cache
php artisan route:cache
php artisan view:cache
```

Jalankan `php artisan db:seed --force` hanya jika deployment memang membutuhkan data awal. Jangan jalankan seed ulang tanpa memeriksa dampaknya pada data produksi.

## 6. Verifikasi

```bash
php artisan config:show app.url
php artisan config:show sanctum.stateful
php artisan tinker --execute 'echo route("xendit.webhook.invoice");'
```

Nilai yang diharapkan: `https://qiw.biz.id`, domain stateful `qiw.biz.id`, dan URL webhook `https://qiw.biz.id/api/xendit/webhook/invoice`. Pastikan juga `https://qiw.biz.id/layanan/<slug>` menampilkan metadata sosial dinamis untuk layanan publik.
