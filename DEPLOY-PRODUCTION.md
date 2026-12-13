# Panduan Deploy ke Produksi (qiw.biz.id)

Dokumen ini dibuat agar AI dapat langsung menjalankan konfigurasi produksi tanpa perlu investigasi ulang.
Domain target: **`qiw.biz.id`** (backend) dan **`qiw.biz.id`** (frontend, SPA di subdomain atau path yang sama).

---

## Konteks Arsitektur Saat Ini

| Komponen | Development (ngrok) | Produksi (target) |
|---|---|---|
| Backend URL | `https://rugulose-unguiltily-rosendo.ngrok-free.dev` | `https://api.qiw.biz.id` |
| Frontend URL | `https://rugulose-unguiltily-rosendo.ngrok-free.dev` | `https://qiw.biz.id` |
| Webhook Xendit | per-invoice `callback_url` (Opsi 1) | per-invoice + dashboard Xendit (Opsi 1+3) |

> **Catatan desain:** `callback_url` per-invoice di kode **tetap dipertahankan** saat produksi.
> Mendaftarkan webhook di dashboard Xendit adalah lapisan tambahan, bukan pengganti.

---

## 1. Variabel `.env` Backend

Ubah file `backend/.env` dengan nilai berikut:

```dotenv
APP_ENV=production
APP_DEBUG=false
APP_URL=https://api.qiw.biz.id
FRONTEND_URL=https://qiw.biz.id
SANCTUM_STATEFUL_DOMAINS=qiw.biz.id

SESSION_DOMAIN=.qiw.biz.id
```

> `SESSION_DOMAIN=.qiw.biz.id` (dengan titik di depan) agar cookie sesi berlaku lintas subdomain
> (`api.qiw.biz.id` ↔ `qiw.biz.id`).

Variabel lain yang perlu diganti ke credential produksi:

```dotenv
DB_HOST=<host-db-produksi>
DB_DATABASE=<nama-db>
DB_USERNAME=<user-db>
DB_PASSWORD=<password-db>

XENDIT_SECRET_KEY=xnd_production_<kunci-produksi>
XENDIT_CALLBACK_TOKEN=<token-produksi>

MAIL_MAILER=smtp
MAIL_HOST=<smtp-host>
MAIL_PORT=587
MAIL_USERNAME=<email>
MAIL_PASSWORD=<password>
MAIL_FROM_ADDRESS="noreply@qiw.biz.id"
```

---

## 2. Variabel `.env` Frontend

Ubah file `frontend/.env.local` (atau buat `frontend/.env.production`):

```dotenv
VITE_BACKEND_URL=https://api.qiw.biz.id
VITE_API_URL=https://api.qiw.biz.id/api
VITE_PUSHER_APP_KEY=<pusher-key-produksi>
VITE_PUSHER_APP_CLUSTER=<pusher-cluster-produksi>
```

Lalu build frontend:

```bash
cd frontend && npm run build
```

---

## 3. Konfigurasi `bootstrap/app.php`

File ini **tidak perlu diubah** untuk produksi. `trustProxies(at: '*')` sudah diterapkan dan tetap
diperlukan jika backend berada di balik reverse proxy/load balancer (Nginx, Cloudflare, dll.).

---

## 4. Daftarkan Webhook di Dashboard Xendit

Setelah domain produksi aktif, daftarkan URL berikut di **Xendit Dashboard → Settings → Callbacks**:

| Event | URL |
|---|---|
| Invoice Paid / Expired | `https://api.qiw.biz.id/api/xendit/webhook/invoice` |
| Refund | `https://api.qiw.biz.id/api/xendit/webhook/refund` |
| Disbursement | `https://api.qiw.biz.id/api/xendit/webhook/disbursement` |

`callback_url` per-invoice di kode tetap aktif dan bekerja bersamaan dengan webhook dashboard.

---

## 5. Perintah Artisan Pasca-Deploy

Jalankan berurutan di server produksi:

```bash
php artisan config:cache
php artisan route:cache
php artisan view:cache
php artisan migrate --force
php artisan db:seed --force   # hanya jika perlu data awal
```

---

## 6. Verifikasi Cepat

```bash
# Pastikan APP_URL sudah benar
php artisan config:show app.url
# → https://api.qiw.biz.id

# Pastikan Sanctum mengenal domain frontend
php artisan config:show sanctum.stateful
# → qiw.biz.id

# Pastikan URL webhook terbentuk dengan benar
php artisan tinker --execute 'echo route("xendit.webhook.invoice");'
# → https://api.qiw.biz.id/api/xendit/webhook/invoice
```
