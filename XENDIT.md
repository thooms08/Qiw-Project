# XENDIT.md — Panduan Integrasi Pembayaran Xendit (QIW)

Dokumen ini menjelaskan bagaimana QIW mengintegrasikan Xendit sebagai gateway pembayaran, cara mengonfigurasi kredensial, alur data dari checkout hingga webhook, dan langkah-langkah pengujian.

---

## 1. Prasyarat

- Akun Xendit (daftar di [xendit.co](https://xendit.co))
- API Key dan Callback Token dari Dashboard Xendit → Settings → API Keys
- URL backend yang bisa dijangkau dari internet untuk menerima webhook (gunakan `ngrok` atau layanan tunnel saat development lokal)

---

## 2. Konfigurasi

### 2.1 File `.env`

Tambahkan atau isi variabel berikut di `backend/.env`:

```env
XENDIT_SECRET_KEY=xnd_production_...        # Secret key dari Dashboard Xendit
XENDIT_CALLBACK_TOKEN=...                   # Callback token dari Dashboard Xendit
XENDIT_WEBHOOK_URL=https://yourdomain.com   # Base URL backend (tanpa trailing slash)
XENDIT_MODE=production                      # "production" atau "development"
```

Untuk mode **development** (Sandbox Xendit), gunakan prefix `xnd_development_...` pada secret key dan ganti `XENDIT_MODE=development`.

### 2.2 File `config/xendit.php`

Konfigurasi dibaca dari `.env` via:

```php
'secret_key'      => env('XENDIT_SECRET_KEY'),
'callback_token'  => env('XENDIT_CALLBACK_TOKEN'),
'webhook_url'     => env('XENDIT_WEBHOOK_URL'),
'mode'            => env('XENDIT_MODE', 'development'),
```

Jalankan `php artisan config:clear` setelah mengubah `.env`.

---

## 3. Alur Pembayaran

### 3.1 Customer membuat pesanan (metode `xendit`)

```
Customer POST /api/orders
        │
        ▼
OrderController@store
  - Hitung total, DP = floor(total × 0.4)
  - Buat record Order (status: waiting_payment)
  - Panggil XenditService::createInvoice()
  - Simpan record Payment (invoice_url, external_id)
  - Jadwalkan ExpireOrderJob (4 jam)
        │
        ▼
Response: { order_code, invoice_url, dp_amount }
        │
        ▼
Customer membuka invoice_url di browser → pilih channel bayar
```

### 3.2 Xendit mengirim webhook setelah pembayaran

```
Xendit POST /api/xendit/webhook/invoice
        │
        ▼
XenditWebhookController@invoice
  - Verifikasi X-CALLBACK-TOKEN via hash_equals()
  - Cek idempotency: webhook_event_id UNIQUE → skip jika duplikat
  - Jika status = PAID:
      └─ OrderStateService::transition(order, 'payment_received')
         → status menjadi waiting_confirmation
         → event NewOrderReceived dikirim ke Mitra
  - Jika status = EXPIRED:
      └─ OrderStateService::transition(order, 'payment_expired')
         → status menjadi cancelled
        │
        ▼
Response: { received: true }
```

### 3.3 Refund (pembatalan oleh Customer atau Mitra)

```
Customer/Mitra POST /api/orders/{code}/cancel
        │
        ▼
OrderController@cancel / PartnerOrderController@cancel
  - Validasi: pesanan boleh dibatalkan (sebelum on_the_way)
  - Dispatch ProcessRefundJob
        │
        ▼
ProcessRefundJob (async)
  - XenditService::createRefund(payment, amount, reason)
  - Simpan record Refund
        │
        ▼
Xendit POST /api/xendit/webhook/refund
  - Update Refund status
  - Jika SUCCESS: catat entri negatif di ledger Mitra (jika sudah ada)
```

---

## 4. XenditService

File: `backend/app/Services/XenditService.php`

### Method `createInvoice(Order $order): array`

Membuat Xendit Invoice untuk pembayaran DP. Mengembalikan `['invoice_id', 'invoice_url', 'expires_at']`.

Payload yang dikirim ke Xendit:
```json
{
  "external_id": "QIW-SEED-001-dp",
  "amount": 216000,
  "description": "DP Pesanan QIW-SEED-001 — Pekerja Bangunan",
  "customer": { "given_names": "Ratna", "email": "ratna@qiw.test" },
  "success_redirect_url": "https://yourdomain.com/pesanan/QIW-SEED-001",
  "failure_redirect_url": "https://yourdomain.com/pesanan/QIW-SEED-001",
  "invoice_duration": 14400
}
```

### Method `createRefund(Payment $payment, int $amount, string $reason): array`

Membuat Xendit Refund. Mengembalikan `['refund_id', 'status']`.

### Error handling

Semua panggilan HTTP ke Xendit dibungkus dalam try-catch. Jika Xendit tidak dapat dijangkau atau mengembalikan error, service melempar `RuntimeException` dengan pesan deskriptif. Controller menangkap ini dan mengembalikan HTTP 502 ke client — **tidak ada crash server**.

---

## 5. Keamanan Webhook

Setiap request ke `/api/xendit/webhook/*` diverifikasi dengan:

```php
$token = $request->header('X-CALLBACK-TOKEN');
if (!hash_equals(config('xendit.callback_token'), (string) $token)) {
    abort(401);
}
```

`hash_equals` mencegah timing attack. Token diambil dari `config('xendit.callback_token')` (tidak pernah hardcoded).

**Idempotency**: kolom `webhook_event_id` pada tabel `payments` adalah UNIQUE. Jika Xendit mengirim event yang sama dua kali, event kedua diabaikan tanpa efek samping.

---

## 6. Pengaturan Webhook di Dashboard Xendit

Masuk ke Dashboard Xendit → Developers → Webhooks, tambahkan:

| Event | URL |
|---|---|
| Invoice Paid / Expired | `https://yourdomain.com/api/xendit/webhook/invoice` |
| Refund Completed / Failed | `https://yourdomain.com/api/xendit/webhook/refund` |

Pastikan Callback Token di Dashboard cocok dengan nilai `XENDIT_CALLBACK_TOKEN` di `.env`.

---

## 7. Development Lokal dengan ngrok

Karena Xendit tidak bisa mengirim webhook ke `localhost`, gunakan tunnel:

```bash
ngrok http 8000
# Output: https://abc123.ngrok.io → http://localhost:8000
```

Lalu set di `.env`:
```env
XENDIT_WEBHOOK_URL=https://abc123.ngrok.io
```

Dan daftarkan URL webhook di Dashboard Xendit (URL ngrok berubah setiap sesi, kecuali pakai ngrok berbayar dengan domain tetap).

---

## 8. Pengujian Tanpa Kredensial Xendit

Jika `XENDIT_SECRET_KEY` belum diisi, seluruh fitur non-pembayaran tetap berfungsi:

- Pesanan dengan metode `cash` tidak memerlukan Xendit sama sekali.
- Pesanan dengan metode `xendit` akan gagal di langkah pembuatan Invoice (mengembalikan error 502), tetapi tidak crash.
- Seeder (`OrderSeeder`) membuat data dummy dengan `invoice_url` palsu sehingga alur UI bisa diuji secara visual.

Untuk menguji alur Xendit secara penuh, gunakan akun Sandbox Xendit dengan kredensial `xnd_development_...`.

---

## 9. File-file Terkait

| File | Fungsi |
|---|---|
| `backend/.env` | Variabel environment Xendit |
| `backend/config/xendit.php` | Konfigurasi Laravel |
| `backend/app/Services/XenditService.php` | Semua panggilan HTTP ke Xendit API |
| `backend/app/Http/Controllers/XenditWebhookController.php` | Penerima webhook Invoice dan Refund |
| `backend/app/Jobs/ProcessRefundJob.php` | Proses refund secara async |
| `backend/app/Jobs/SettleOrderJob.php` | Catat komisi ke ledger Mitra |
| `backend/database/migrations/*_create_payments_table.php` | Skema tabel payments + webhook_event_id |
| `backend/database/migrations/*_create_refunds_table.php` | Skema tabel refunds |
| `backend/routes/api.php` | Route webhook (tidak butuh Sanctum auth) |

---

*Dokumen ini ditulis 9 Desember 2026.*
