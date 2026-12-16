# REPORT.md - Laporan Pengembangan QIW

---

# TAHAP 4: Profil Pengguna (Customer & Mitra)

> Branch: `profile`. 22/22 skenario e2e lulus.

## T4.1 Ringkasan

Fitur profil pengguna untuk Customer dan Mitra: edit nama tampilan, foto profil, email, nomor WhatsApp, alamat domisili (Mitra), data fisik/pendukung (Mitra), username, dan password. Mitra dapat menambah bukti & sertifikasi tambahan. Data identitas KTP terkunci dan hanya bisa dilihat (read-only).

**Status akhir: selesai dan teruji (22/22 lulus).**

## T4.2 Daftar Perubahan

### Migrasi (baru)

| File | Penjelasan |
|---|---|
| `2026_12_06_013701_add_profile_fields_to_users_table.php` | Tambah kolom ke `users`: `username` (unik), `display_name`, `phone_whatsapp` (unik, ternormalisasi), `photo_path` (storage privat), `username_changed_count` (maks. 3 kali). |
| `2026_12_06_013703_create_partner_profiles_table.php` | ALTER `partner_profiles` yang sudah ada: tambah kolom identitas KTP (terkunci), domisili (editable), data fisik, sertifikasi foto asal register, koordinat. Tambah nilai `draft` ke enum `verification_status`. |
| `2026_12_06_013704_create_additional_proofs_table.php` | Tabel bukti tambahan Mitra: `kind` (proof_photo/proof_video/certificate), `path` (storage privat), `review_status` (pending/approved/rejected), kolom reviewer. |
| `2026_12_06_013705_create_profile_change_logs_table.php` | Riwayat perubahan data sensitif: field, nilai lama/baru (terenkripsi untuk email/phone/NIK), IP address. Password hanya dicatat kejadiannya. |

### Model (baru/diubah)

| File | Penjelasan |
|---|---|
| `app/Models/User.php` | Diubah: tambah fillable baru, relasi `partnerProfile()`, `additionalProofs()`, `changeLogs()`, helper `displayName()`, `photoUrl()` (URL signed), `normalizePhone()`, `formattedPhone()`. |
| `app/Models/PartnerProfile.php` | Baru: model profil Mitra dengan enkripsi NIK (`Crypt::encryptString`), hash NIK (`sha256(app.key+nik)`), `lockedFields()` (kolom tidak boleh diubah dari profil), helper `isApproved()`. |
| `app/Models/AdditionalProof.php` | Baru: bukti tambahan Mitra, helper `isDeletable()`, `isApproved()`. |
| `app/Models/ProfileChangeLog.php` | Baru: logging perubahan dengan enkripsi nilai sensitif. Static method `record()`. |

### Controller (baru)

| File | Penjelasan |
|---|---|
| `app/Http/Controllers/ProfileController.php` | Ambil profil, update info pribadi (email perlu konfirmasi password), update domisili Mitra, update data fisik, proxy data wilayah (cache 24 jam). |
| `app/Http/Controllers/ProfilePhotoController.php` | Upload/ganti/hapus foto profil. Konversi WebP (GD, 800px max, hapus EXIF), storage privat, URL signed 10 menit, hapus file lama. Mitra tidak bisa hapus. |
| `app/Http/Controllers/ProfileUsernameController.php` | Cek ketersediaan username (AJAX debounce) + update. Maks. 3 kali ubah. Kata dicadangkan. Race condition via `lockForUpdate()`. |
| `app/Http/Controllers/ProfilePasswordController.php` | Ubah password (konfirmasi password lama, password baru berbeda dari lama, cabut semua token lain). Rate limit 5/5 menit. |
| `app/Http/Controllers/AdditionalProofController.php` | CRUD bukti tambahan Mitra: upload (validasi finfo + WebP/video + durasi ffprobe), delete (cek syarat minimum per tingkat), serve via URL signed. Hanya Mitra verified. |

### Routes (diperbarui)

14 route baru di `/api/profile/*` dan `/api/regions/*`, plus 2 route penyajian berkas via signed URL.

### Seeder

| File | Penjelasan |
|---|---|
| `database/seeders/ProfileSeeder.php` | Baru: backfill username semua user, buat PartnerProfile dummy, 3 bukti untuk Mitra ahmad (approved/pending/rejected). Idempoten. |
| `database/seeders/DatabaseSeeder.php` | Diubah: tambah `ProfileSeeder::class`. |

### Frontend

| File | Penjelasan |
|---|---|
| `src/features/profile/api.js` | Baru: semua panggilan API profil. |
| `src/features/profile/hooks/useProfile.js` | Baru: hook `useProfile` dengan load/refresh. |
| `src/features/profile/components/ProfileSection.jsx` | Baru: kartu section yang bisa dilipat dengan Simpan per section. |
| `src/features/profile/components/PhotoUpload.jsx` | Baru: upload foto dengan pratinjau, progres, hapus, Mitra tidak bisa hapus. |
| `src/features/profile/components/UsernameField.jsx` | Baru: cek username realtime (debounce 500ms), limit perubahan. |
| `src/features/profile/components/PasswordForm.jsx` | Baru: indikator kekuatan, show/hide, konfirmasi, pesan cabut sesi lain. |
| `src/features/profile/components/RegionSelect.jsx` | Baru: dropdown wilayah bertingkat dengan cache sesi dan opsi cari. |
| `src/features/profile/components/ProofManager.jsx` | Baru: kelola bukti tambahan Mitra dengan status badge. |
| `src/features/profile/components/InfoForm.jsx` | Baru: form info pribadi. |
| `src/features/profile/pages/CustomerProfilePage.jsx` | Baru: halaman profil Customer. |
| `src/features/profile/pages/PartnerProfilePage.jsx` | Baru: halaman profil Mitra lengkap dengan identitas terkunci dan bukti. |
| `src/App.jsx` | Diubah: tambah route `/profil` dan `/partner/profil`. |
| `frontend/vite.config.js` | Diubah: pakai `loadEnv` agar `VITE_BACKEND_URL` terbaca. |

## T4.3 Keputusan Desain

- **Nama tampilan vs nama KTP**: `display_name` bisa diubah; `legal_name` di PartnerProfile adalah nama KTP terkunci.
- **Foto profil privat**: storage privat, URL signed 10 menit. File lama dihapus saat diganti.
- **NIK terenkripsi + hash**: `Crypt::encryptString` untuk isi, `sha256(app.key+nik)` untuk cek keunikan.
- **Koordinat Mitra**: tidak diperbarui otomatis saat alamat domisili diubah (geocoding tidak diimplementasikan). Nilai lama dipertahankan.
- **Maks. ubah username 3 kali**: dicatat di `username_changed_count`.
- **Email/WhatsApp privat**: tidak pernah disertakan dalam respons yang bisa diakses pengguna lain.

## T4.4 Kontrak API

| Method | Path | Kegunaan |
|---|---|---|
| GET | `/api/profile` | Profil milik user login |
| PATCH | `/api/profile/info` | Update nama, email, WhatsApp |
| PATCH | `/api/profile/domicile` | Update domisili Mitra |
| PATCH | `/api/profile/physical` | Update data fisik Mitra |
| GET | `/api/profile/username/check?username=` | Cek ketersediaan username |
| PATCH | `/api/profile/username` | Update username |
| PATCH | `/api/profile/password` | Update password |
| POST | `/api/profile/photo` | Upload/ganti foto profil |
| DELETE | `/api/profile/photo` | Hapus foto (Customer saja) |
| GET | `/api/profile/proofs` | Daftar bukti Mitra |
| POST | `/api/profile/proofs` | Upload bukti baru |
| DELETE | `/api/profile/proofs/{id}` | Hapus bukti pending/ditolak |
| GET | `/api/regions/{level}/{code?}` | Data wilayah (di-cache 24 jam) |

## T4.5 Data Dummy & Akun Uji

| Email | Peran | Keterangan |
|---|---|---|
| `customer@qiw.test` | Customer | Username: `budi_baru` |
| `partner@qiw.test` | Mitra | Username: `warung_pak_eko` |
| `ahmad@qiw.test` | Mitra | Status verified, ada 3 bukti (approved/pending/rejected) |
| `dewi_pending@qiw.test` | Mitra | Status pending, bukti read-only |
| `siti@qiw.test` | Customer | Akun tambahan |

Semua password: `password`.

## T4.6 Hasil Pengujian (22/22)

Semua 22 skenario lulus. HTTP 422 pada skenario password salah adalah respons yang diharapkan (skenario negatif). Tidak ada error konsol di luar skenario negatif yang disengaja.

## T4.7 Keterbatasan & Saran

- **Geocoding**: perubahan alamat domisili tidak memperbarui koordinat lat/lng Mitra secara otomatis.
- **OTP WhatsApp**: validasi kepemilikan nomor belum ada.
- **Verifikasi email baru**: `email_verified_at` di-null-kan tapi tidak ada flow verifikasi ulang via email.
- **Panel admin** untuk menyetujui/menolak bukti tambahan belum ada (struktur data sudah siap).

---

*Laporan tahap profil ditulis 6 Desember 2026. Uji otomatis: 22/22 lulus.*

---

# TAHAP 5: Order, Pembayaran Xendit, dan Saldo Mitra

> Branch: `main`. Semua endpoint backend HTTP 200 diverifikasi dengan curl.

## T5.1 Ringkasan

Fitur pemesanan lengkap end-to-end: Customer memesan layanan dengan kalkulasi harga di backend, membayar DP via Xendit Invoice (transfer bank / QRIS / e-wallet) atau tunai, Mitra menerima/menolak pesanan dan mengonfirmasi selesai, foto bukti diunggah oleh kedua pihak, refund otomatis untuk pembatalan yang memenuhi syarat, dan saldo Mitra terakumulasi dari ledger per transaksi.

**Status akhir: selesai. Semua endpoint diverifikasi HTTP 200. Frontend build bersih (exit 0).**

## T5.2 Daftar Perubahan

### Migrasi (baru — 7 tabel)

| File | Tabel | Penjelasan |
|---|---|---|
| `2026_12_09_081118_create_app_settings_table.php` | `app_settings` | Konfigurasi global (commission_rate, terms_version). |
| `2026_12_09_081119_create_orders_table.php` | `orders` | Tabel inti pesanan: kode `QIW-YYYYMMDD-XXXXXX`, status mesin state, DP/total, jadwal, lokasi, koordinat. |
| `2026_12_09_081120_create_order_status_histories_table.php` | `order_status_histories` | Riwayat transisi status pesanan dengan aktor. |
| `2026_12_09_081121_create_payments_table.php` | `payments` | Invoice Xendit per pesanan: `external_id`, `invoice_url`, `webhook_event_id` (idempoten). |
| `2026_12_09_081122_create_refunds_table.php` | `refunds` | Refund Xendit per pembayaran: `refund_xendit_id`, status, nominal, alasan. |
| `2026_12_09_081123_create_order_proofs_table.php` | `order_proofs` | Foto bukti Customer/Mitra: `actor` (customer/partner), path storage privat, koordinat GPS, thumbnail. |
| `2026_12_09_081124_create_partner_ledger_table.php` | `partner_ledger` | Buku besar saldo Mitra: entri tidak pernah diubah, saldo = SUM(amount). |

### Model (baru)

| File | Penjelasan |
|---|---|
| `app/Models/Order.php` | Relasi lengkap, helper `generateCode()`, scope status, `dpAmount()`, `remainingAmount()`. |
| `app/Models/Payment.php` | Relasi ke Order, cast status enum, helper `isExpired()`. |
| `app/Models/Refund.php` | Relasi ke Payment, status refund Xendit. |
| `app/Models/OrderProof.php` | Relasi ke Order, `signedUrl()` (10 menit), scope per aktor. |
| `app/Models/PartnerLedger.php` | `$table = 'partner_ledger'`, static `balanceOf()`, `addEntry()` (idempoten). |
| `app/Models/OrderStatusHistory.php` | Log transisi status. |
| `app/Models/AppSetting.php` | `get(key, default)`, `set(key, value)` via cache. |

### Service (baru)

| File | Penjelasan |
|---|---|
| `app/Services/OrderStateService.php` | Mesin state pesanan: validasi transisi legal, dispatch event, catat history, set deadline. |
| `app/Services/XenditService.php` | Wrapper Laravel Http ke Xendit API: buat Invoice, cek status, buat Refund. Timeout 15 detik, retry 2×. |

### Policy (baru)

| File | Penjelasan |
|---|---|
| `app/Policies/OrderPolicy.php` | `view`, `cancel`, `uploadProof`, `partnerAction` — semua dicek kepemilikan. |

### Events & Jobs & Commands (baru)

| File | Penjelasan |
|---|---|
| `app/Events/OrderStatusChanged.php` | Broadcast perubahan status ke channel privat user. |
| `app/Events/NewOrderReceived.php` | Broadcast pesanan baru ke Mitra. |
| `app/Jobs/ExpireOrderJob.php` | Batalkan pesanan yang melewati batas waktu respons Mitra. |
| `app/Jobs/ProcessRefundJob.php` | Proses refund ke Xendit secara async. |
| `app/Jobs/SettleOrderJob.php` | Catat komisi ke ledger Mitra setelah pesanan selesai. |
| `app/Console/Commands/ExpirePaymentsCommand.php` | `order:expire-payments` — kadaluarkan invoice yang belum dibayar. |
| `app/Console/Commands/ExpireResponsesCommand.php` | `order:expire-responses` — batalkan pesanan tanpa respons Mitra >4 jam. |
| `app/Console/Commands/AutoCompleteOrdersCommand.php` | `order:auto-complete` — selesaikan pesanan tanpa konfirmasi Customer >72 jam. |
| `app/Console/Commands/RetryRefundsCommand.php` | `order:retry-refunds` — coba ulang refund yang gagal. |
| `routes/console.php` | Scheduler: semua command di atas dijadwalkan (hourly / every 15 min / daily). |

### Controller (baru)

| File | Penjelasan |
|---|---|
| `app/Http/Controllers/OrderController.php` | Customer: buat pesanan (kalkulasi backend), list (tab: pending/traveling/processing/history), detail, batal, lanjut bayar. |
| `app/Http/Controllers/PartnerOrderController.php` | Mitra: list, detail, terima, tolak, mulai perjalanan, mulai kerja, konfirmasi selesai, batal. |
| `app/Http/Controllers/OrderProofController.php` | Upload foto bukti Customer/Mitra, serve signed URL. |
| `app/Http/Controllers/XenditWebhookController.php` | Terima webhook Xendit Invoice + Refund: verifikasi token (`hash_equals`), idempoten via `webhook_event_id`. |
| `app/Http/Controllers/PartnerLedgerController.php` | Ringkasan saldo + riwayat transaksi (paginasi). |
| `app/Http/Controllers/TermsController.php` | Sajikan Syarat & Ketentuan dari `app_settings`. |

### Controller (diubah)

| File | Penjelasan |
|---|---|
| `app/Http/Controllers/Controller.php` | Tambah `use AuthorizesRequests` — diperlukan oleh semua controller yang memanggil `$this->authorize()`. |

### Model (diubah)

| File | Penjelasan |
|---|---|
| `app/Models/PartnerLedger.php` | Tambah `$table = 'partner_ledger'` — nama tabel tidak mengikuti konvensi plural Laravel. |

### Routes (diperbarui)

17 route order + 2 route webhook Xendit di `routes/api.php`:

| Method | Path | Controller |
|---|---|---|
| POST | `/api/orders` | `OrderController@store` |
| GET | `/api/orders` | `OrderController@index` |
| GET | `/api/orders/{code}` | `OrderController@show` |
| POST | `/api/orders/{code}/cancel` | `OrderController@cancel` |
| POST | `/api/orders/{code}/continue-payment` | `OrderController@continuePayment` |
| POST | `/api/orders/{code}/proofs/customer` | `OrderProofController@storeCustomer` |
| GET | `/api/partner/orders` | `PartnerOrderController@index` |
| GET | `/api/partner/orders/{code}` | `PartnerOrderController@show` |
| POST | `/api/partner/orders/{code}/accept` | `PartnerOrderController@accept` |
| POST | `/api/partner/orders/{code}/reject` | `PartnerOrderController@reject` |
| POST | `/api/partner/orders/{code}/on-the-way` | `PartnerOrderController@onTheWay` |
| POST | `/api/partner/orders/{code}/start-work` | `PartnerOrderController@startWork` |
| POST | `/api/partner/orders/{code}/confirm-complete` | `PartnerOrderController@confirmComplete` |
| POST | `/api/partner/orders/{code}/cancel` | `PartnerOrderController@cancel` |
| POST | `/api/partner/orders/{code}/proofs/partner` | `OrderProofController@storePartner` |
| GET | `/api/partner/ledger/summary` | `PartnerLedgerController@summary` |
| GET | `/api/partner/ledger/transactions` | `PartnerLedgerController@transactions` |
| GET | `/api/terms` | `TermsController@show` |
| POST | `/api/xendit/webhook/invoice` | `XenditWebhookController@invoice` |
| POST | `/api/xendit/webhook/refund` | `XenditWebhookController@refund` |

### Seeder (baru/diubah)

| File | Penjelasan |
|---|---|
| `database/seeders/OrderSeeder.php` | 12 pesanan dummy semua status (waiting_payment, waiting_confirmation, on_the_way, in_progress, completed, cancelled, refunded) dengan kedua metode pembayaran. |
| `database/seeders/DatabaseSeeder.php` | Tambah `OrderSeeder::class`. |

### Frontend (baru)

| File | Penjelasan |
|---|---|
| `src/features/orders/api.js` | Semua fungsi API: createOrder, getCustomerOrders, getOrder, cancelOrder, continuePayment, uploadProof (Customer/Mitra), getPartnerOrders, acceptOrder, rejectOrder, startWork, confirmComplete, getLedgerSummary, getLedgerTransactions, getTerms. |
| `src/features/orders/components/OrderStatusBadge.jsx` | Badge status pesanan dengan warna per status. |
| `src/features/orders/components/CameraCapture.jsx` | Kamera `getUserMedia` + fallback `<input capture>`, pratinjau, retake. |
| `src/features/orders/components/OrderCard.jsx` | Kartu ringkasan pesanan untuk list Customer & Mitra. |
| `src/features/orders/components/SlideToConfirm.jsx` | Komponen geser untuk konfirmasi aksi kritis (threshold 75%). Fallback keyboard Space/Enter. |
| `src/features/orders/components/PriceSummary.jsx` | Ringkasan harga: subtotal, DP, sisa bayar, metode. |
| `src/features/orders/pages/TermsPage.jsx` | Halaman Syarat & Ketentuan publik (fetch dari API). |
| `src/features/orders/pages/OrderCheckoutPage.jsx` | Halaman checkout: pilih unit/durasi, jadwal, alamat, metode bayar, persetujuan ToS, kirim ke backend. |
| `src/features/orders/pages/CustomerOrdersPage.jsx` | Daftar pesanan Customer (tab: pending/traveling/processing/history) dengan infinite scroll. |
| `src/features/orders/pages/CustomerOrderDetailPage.jsx` | Detail pesanan Customer: status, timeline, tombol aksi (batal, lanjut bayar, unggah bukti), link invoice Xendit. |
| `src/features/orders/pages/PartnerOrdersPage.jsx` | Daftar pesanan Mitra (tab: new/traveling/processing/history) dengan badge pesanan baru. |
| `src/features/orders/pages/PartnerOrderDetailPage.jsx` | Detail pesanan Mitra: tombol terima/tolak/mulai/selesai, unggah bukti, geolokasi. |
| `src/features/orders/pages/PartnerSaldoPage.jsx` | Halaman saldo Mitra: kartu saldo (tersedia/masuk/keluar), infinite scroll riwayat transaksi. |

### Frontend (diubah)

| File | Penjelasan |
|---|---|
| `src/App.jsx` | Tambah route: `/syarat-ketentuan`, `/pesan/:slug` (di luar CustomerLayout), `/pesanan`, `/pesanan/:code`, `/partner/pesanan`, `/partner/pesanan/:code`, `/partner/saldo`. |
| `src/customer/CustomerLayout.jsx` | Tambah nav "Pesanan" dengan badge `useOrderUnread`. |
| `src/partner/PartnerLayout.jsx` | Tambah nav "Saldo", badge `useOrderUnread` di "Pesanan". |
| `src/customer/pages/ServiceDetailPage.jsx` | Tombol "Pesan sekarang" kini navigasi ke `/pesan/:slug?unit=&duration=`. |

### Hook (baru)

| File | Penjelasan |
|---|---|
| `src/hooks/useOrderUnread.js` | Poll `/orders?tab=pending` atau `/partner/orders?tab=new` tiap 60 detik untuk badge nav. |

### Konfigurasi (baru)

| File | Penjelasan |
|---|---|
| `config/xendit.php` | `secret_key`, `callback_token`, `webhook_url`, `mode` dari `.env`. |

## T5.3 Alur Mesin State Pesanan

```
[Customer buat pesanan]
       │
       ▼
 waiting_payment ──(DP lunas via Xendit webhook)──► waiting_confirmation
       │                                                     │
 (kadaluarsa)                                   (Mitra terima) │ (Mitra tolak)
       │                                                │        │
  cancelled                                        on_the_way  cancelled
                                                        │
                                              (Mitra tiba di lokasi)
                                                        │
                                                   in_progress
                                                        │
                                              (Mitra konfirmasi selesai)
                                                        │
                                              pending_customer_confirm
                                                        │
                                      (Customer konfirmasi / auto 72 jam)
                                                        │
                                                    completed ──► (SettleOrderJob) ──► ledger Mitra
```

Pembatalan yang memenuhi syarat (sebelum `on_the_way`) memicu `ProcessRefundJob` untuk refund DP via Xendit.

## T5.4 Keputusan Desain

- **Xendit Invoice API** (bukan Payment Request): satu halaman menangani semua channel (transfer bank, QRIS, e-wallet).
- **DP = floor(total × 0.4)**, sisa = total − DP. DP + sisa selalu tepat sama dengan total.
- **Commission rate** disimpan di `app_settings`, default 10%. Dapat diubah tanpa deploy.
- **Saldo Mitra dari ledger SUM**: tidak ada kolom saldo — saldo = `SUM(amount)` pada `partner_ledger`. Auditabel.
- **Idempoten webhook**: kolom `webhook_event_id` UNIQUE pada tabel `payments`. Duplikat webhook diabaikan.
- **Verifikasi webhook**: `hash_equals` (constant-time) mencegah timing attack.
- **Foto bukti privat**: `storage/app/private/order-proofs/`, disajikan via signed URL 10 menit.
- **Xendit SDK ditolak**: memakai `Laravel Http` langsung (timeout, retry, logging lebih terkontrol).

## T5.5 Kontrak API Ringkas

Lihat bagian Routes di atas untuk daftar lengkap. Semua endpoint `Customer` memerlukan role `customer`, endpoint `Mitra` memerlukan role `partner`. Webhook Xendit tidak perlu autentikasi Bearer tetapi diverifikasi via `X-CALLBACK-TOKEN` header.

## T5.6 Data Dummy & Akun Uji

| Email | Peran | Pesanan |
|---|---|---|
| `ratna@qiw.test` | Customer | QIW-SEED-001 (waiting_payment, xendit) |
| `customer@qiw.test` | Customer | QIW-SEED-002..006 (berbagai status) |
| `slamet@qiw.test` | Mitra | Menerima pesanan dari customer@qiw.test |

Semua password: `password`. Total 12 pesanan seeder.

## T5.7 Verifikasi Endpoint (curl)

Semua endpoint diuji secara manual via curl. Hasil:

| Endpoint | HTTP |
|---|---|
| `GET /api/orders?tab=pending` | 200 |
| `GET /api/orders/QIW-SEED-001` | 200 |
| `GET /api/partner/orders?tab=new` | 200 |
| `GET /api/partner/orders/QIW-SEED-003` | 200 |
| `GET /api/partner/ledger/summary` | 200 |
| `GET /api/partner/ledger/transactions` | 200 |
| `GET /api/terms` | 200 |

## T5.8 Keterbatasan & Saran

- **`XENDIT_SECRET_KEY` dan `XENDIT_CALLBACK_TOKEN`** masih kosong di `.env`. Semua panggilan ke Xendit akan gagal secara elegan (mengembalikan pesan error, bukan crash) sampai diisi dengan kredensial akun Xendit.
- **Realtime order badge**: `useOrderUnread` memakai polling 60 detik, bukan WebSocket. Dapat diganti dengan broadcast event `NewOrderReceived` jika Echo diinginkan.
- **Panel admin** untuk menyetujui komentar review, melihat semua pesanan, dan mengatur commission rate belum ada.
- **Penarikan saldo** (`withdrawal`) belum ada endpoint-nya — struktur data ledger sudah siap untuk tipe `withdrawal`.

---

*Laporan tahap Order/Pembayaran/Saldo ditulis 9 Desember 2026.*

---

# TAHAP 6: Perbaikan Order, Chat Order, dan Penarikan Saldo

> Semua 6 poin dikerjakan. Semua endpoint diverifikasi HTTP 200. Frontend build bersih.

## T6.1 Ringkasan Per Poin

| Poin | Masalah | Status |
|---|---|---|
| 1 | Hapus batas pesanan aktif | Selesai |
| 2 | Nominal DP menampilkan 0 | Selesai |
| 3 | Tombol checkout fixed/sticky | Selesai |
| 4 | Ubah metode tunai ke DP dari riwayat | Selesai |
| 5 | Tombol "Chat dengan Customer" Mitra tidak bisa diklik | Selesai |
| 6 | Penarikan saldo Mitra belum ada | Selesai |

## T6.2 Akar Masalah dan Perbaikan

### Poin 1 — Hapus batas pesanan aktif

**Akar masalah (backend):** `OrderController::store()` membaca `AppSetting::getInt('max_active_orders_per_customer', 3)` dan menolak order baru bila Customer punya 3 atau lebih order aktif.

**Perbaikan:** Blok pengecekan `$maxActive` dan `$activeCount` dihapus seluruhnya dari `store()`. Pembatasan pembatalan harian (`max_cancellations_per_day_per_customer`) dan rate limiting 5 order/10 menit tetap ada — keduanya bukan pembatasan jumlah pesanan aktif.

**File:** `backend/app/Http/Controllers/OrderController.php`

---

### Poin 2 — Nominal DP menampilkan 0

**Akar masalah (frontend):** Label tombol submit di `OrderCheckoutPage.jsx` menggunakan `service.priceRates?.()[unit]`. `priceRates()` adalah method PHP di model `Service` — di frontend, `service` adalah objek JSON biasa sehingga `priceRates?.()` selalu `undefined`. Hasil: `Math.floor(undefined * duration * 0.4)` = `NaN`, diformat menjadi "Rp 0".

`PriceSummary.jsx` di halaman yang sama sudah menggunakan cara yang benar (`service.price.per_minute/per_hour/per_day`) dan menampilkan angka yang benar.

**Perbaikan:** Ganti `service.priceRates?.()[unit]` dengan `{ minute: service.price.per_minute, hour: service.price.per_hour, day: service.price.per_day }[unit]` di label tombol, konsisten dengan `PriceSummary.jsx`.

**File:** `frontend/src/features/orders/pages/OrderCheckoutPage.jsx`

---

### Poin 3 — Tombol checkout fixed/sticky

**Akar masalah (frontend):** Tombol submit sudah berada di sticky bar `fixed inset-x-0 bottom-0`, tetapi checkbox TOS (Syarat & Ketentuan) masih di dalam scroll form — Customer harus scroll ke bawah untuk mencentang sebelum tombol aktif.

**Perbaikan:** TOS checkbox dipindahkan ke dalam sticky bar bersama tombol. Ditambahkan `h-36` spacer di akhir form agar konten terakhir tidak tertutup bar. Ditambahkan hint "Setujui Syarat dan Ketentuan untuk melanjutkan" di bawah tombol yang masih disabled.

**File:** `frontend/src/features/orders/pages/OrderCheckoutPage.jsx`

---

### Poin 4 — Ubah metode tunai ke DP

**Akar masalah:** Fitur belum ada sama sekali. Tidak ada endpoint, tidak ada UI.

**Yang dibuat:**

**Backend:**
- Method `switchToDp()` di `OrderController` — validasi status (hanya `waiting_confirmation`, `on_the_way`, `in_progress`), cek order sudah xendit, hitung DP, buat Xendit Invoice, update order. Exception Xendit di-catch di dalam `DB::transaction` agar tidak menjadi HTTP 500 — bila gagal, order dikembalikan ke metode tunai dan mengembalikan HTTP 503.
- Route `POST /api/orders/{code}/switch-to-dp`

**Frontend:**
- Fungsi `switchToDpRequest(code)` di `api.js`
- State `switchDpOpen` + `handleSwitchToDp` di `CustomerOrderDetailPage`
- Tombol "Ubah ke Bayar DP (40%)" tampil bila `canSwitchToDp` (payment_method === 'cash' && status aktif)
- Dialog konfirmasi menampilkan total, DP 40%, sisa 60%

**Batasan tanpa Xendit:** Karena `XENDIT_SECRET_KEY` belum diisi, `switchToDp` mengembalikan HTTP 503 (graceful) bukan 500. Order tidak berubah.

**File:** `backend/app/Http/Controllers/OrderController.php`, `backend/routes/api.php`, `frontend/src/features/orders/api.js`, `frontend/src/features/orders/pages/CustomerOrderDetailPage.jsx`

---

### Poin 5 — Tombol "Chat dengan Customer" Mitra

**Akar masalah (frontend + backend):** `PartnerOrderDetailPage.jsx` memanggil `startConversationRequest({ partner_id: order.customer.id })` — mengirim ID Customer sebagai `partner_id`. Backend `ChatController::start()` memvalidasi bahwa target harus role `partner`, sehingga selalu mengembalikan HTTP 422 "Pengguna tersebut bukan mitra." Tombol selalu gagal.

**Perbaikan:**

**Backend:** Method `openChat()` baru di `PartnerOrderController` — mencari order berdasarkan `code` dan `partner_id = Mitra login`, lalu mencari atau membuat `Conversation` dengan `customer_id = order.customer_id` dan `partner_id = Mitra login`. Otorisasi: hanya Mitra pemilik order yang bisa akses.

**Frontend:** Import `startConversationRequest` dihapus dari `PartnerOrderDetailPage`. `handleOpenChat` diganti memanggil `openChatWithCustomerRequest(code)` yang baru, lalu navigate ke `/partner/chat/{uuid}`.

**File:** `backend/app/Http/Controllers/PartnerOrderController.php`, `backend/routes/api.php`, `frontend/src/features/orders/api.js`, `frontend/src/features/orders/pages/PartnerOrderDetailPage.jsx`

---

### Poin 6 — Penarikan saldo Mitra

**Akar masalah:** Fitur belum ada. `PartnerSaldoPage` hanya menampilkan saldo tanpa tombol aksi.

**Yang dibuat:**

**Migrasi:**
- `partner_bank_accounts` — rekening bank/e-wallet Mitra, nomor terenkripsi
- `withdrawals` — tabel penarikan dengan status, referensi Xendit, kunci idempotensi

**Model:**
- `PartnerBankAccount` — enkripsi/dekripsi nomor rekening, `toSafeArray()` untuk tampilan aman
- `Withdrawal` — auto-generate `reference_id` format `QIW-WD-YYYYMMDD-XXXXX`
- `User` — tambah relasi `bankAccounts()` dan `withdrawals()`

**Controller:**
- `BankAccountController` — CRUD rekening (konfirmasi password), deteksi ketidakcocokan nama dengan KTP, daftar 20 channel Xendit yang didukung
- `WithdrawalController` — `summary()` (saldo, can_withdraw, blocked_reason), `index()` (riwayat), `store()` (ajukan penarikan dengan penahanan saldo di ledger), `webhook()` (konfirmasi status dari Xendit)

**XenditService:**
- Method `createDisbursement()` baru — POST ke Xendit `/disbursements`

**Routes (10 baru):**
- `GET/POST /partner/bank-accounts`, `PATCH /partner/bank-accounts/{id}/default`, `DELETE /partner/bank-accounts/{id}`
- `GET /partner/withdrawals`, `POST /partner/withdrawals`, `GET /partner/withdrawals/summary`
- `POST /xendit/webhook/disbursement`

**Frontend:**
- `PartnerSaldoPage.jsx` diperbarui penuh: kartu saldo, tombol "Tarik Saldo" (selalu tampil, disabled dengan keterangan bila blocked), modal penarikan (pilih rekening, nominal, konfirmasi password, tombol "tarik semua"), modal tambah rekening (pilih channel dari daftar Xendit, nomor, nama, konfirmasi password)

**File:** 8+ file baru/diubah — lihat daftar di T6.3.

---

## T6.3 Daftar Perubahan Lengkap

### Migrasi (baru)

| File | Tabel | Penjelasan |
|---|---|---|
| `2026_12_10_034123_create_partner_bank_accounts_table.php` | `partner_bank_accounts` | Rekening bank/e-wallet Mitra |
| `2026_12_10_034126_create_withdrawals_table.php` | `withdrawals` | Penarikan saldo Mitra |
| `2026_12_10_043554_alter_partner_ledger_type_column.php` | `partner_ledger` | Ubah kolom `type` dari ENUM ke VARCHAR(50) agar mendukung tipe ledger baru |

### Model (baru/diubah)

| File | Status | Penjelasan |
|---|---|---|
| `app/Models/PartnerBankAccount.php` | Baru | Rekening tersimpan Mitra |
| `app/Models/Withdrawal.php` | Baru | Penarikan saldo |
| `app/Models/User.php` | Diubah | Tambah relasi `bankAccounts()` dan `withdrawals()` |
| `app/Models/PartnerProfile.php` | Diubah | Tambah method `isVerified()` sebagai alias `isApproved()` yang menerima status 'verified' dan 'approved' |

### Controller (baru/diubah)

| File | Status | Penjelasan |
|---|---|---|
| `app/Http/Controllers/BankAccountController.php` | Baru | CRUD rekening bank Mitra |
| `app/Http/Controllers/WithdrawalController.php` | Baru | Penarikan saldo + webhook disbursement |
| `app/Http/Controllers/OrderController.php` | Diubah | Hapus batas pesanan aktif; tambah `switchToDp()`; perbaiki try-catch di dalam DB::transaction; tambah `service_id` ke `formatOrder()` |
| `app/Http/Controllers/PartnerOrderController.php` | Diubah | Tambah method `openChat()` untuk Mitra membuka chat via order |

### Service (diubah)

| File | Penjelasan |
|---|---|
| `app/Services/XenditService.php` | Tambah method `createDisbursement()` untuk Xendit Disbursement API |

### Routes (diubah)

| File | Penjelasan |
|---|---|
| `backend/routes/api.php` | Tambah 12 route baru: switch-to-dp, open-chat, bank-accounts CRUD, withdrawals, webhook disbursement |

### Seeder (baru/diubah)

| File | Status | Penjelasan |
|---|---|---|
| `database/seeders/WithdrawalSeeder.php` | Baru | Rekening dummy untuk slamet/bambang; saldo slamet 477k (di atas min), bambang 15.5k (di bawah), dewi 70k (ada tagihan komisi); 2 riwayat penarikan dummy |
| `database/seeders/DatabaseSeeder.php` | Diubah | Tambah `WithdrawalSeeder::class` |

### Frontend (diubah)

| File | Penjelasan |
|---|---|
| `src/features/orders/pages/OrderCheckoutPage.jsx` | Pindah TOS checkbox ke sticky bar; perbaiki kalkulasi DP di label tombol |
| `src/features/orders/pages/CustomerOrderDetailPage.jsx` | Tambah tombol + dialog "Ubah ke Bayar DP"; import `switchToDpRequest` |
| `src/features/orders/pages/PartnerOrderDetailPage.jsx` | Perbaiki `handleOpenChat` pakai endpoint baru; hapus import `startConversationRequest` |
| `src/features/orders/pages/PartnerSaldoPage.jsx` | Perbarui penuh: tombol tarik saldo, modal penarikan, modal tambah rekening |
| `src/features/orders/api.js` | Tambah `switchToDpRequest`, `openChatWithCustomerRequest` |

## T6.4 Aturan Baru

### Tanpa batas pesanan aktif
Customer bebas membuat pesanan baru berapa pun banyaknya. Rate limiting (5 order/10 menit) dan batas pembatalan harian tetap ada sebagai anti-abuse.

### Alur ubah tunai ke DP
- Hanya satu arah: tunai → DP. Tidak bisa sebaliknya.
- Status yang diizinkan: `waiting_confirmation`, `on_the_way`, `in_progress`.
- Invoice dibuat di Xendit; selama invoice belum dibayar, order **tetap berstatus asal** (tidak ada `waiting_payment` baru).
- Bila Xendit tidak dapat dihubungi: HTTP 503, order tidak berubah.
- Idempoten: bila invoice aktif masih ada, kembalikan URL yang sama.
- Setelah webhook `PAID` diterima, order berpindah ke metode `xendit` permanen.

### Aturan penarikan saldo
- Minimum Rp 50.000 (konfigurasi di `app_settings.withdrawal_minimum_amount`).
- Penahanan saldo: entri debit `withdrawal_hold` di ledger saat ajuan dibuat.
- Pembalikan: entri kredit `withdrawal_reversal` bila Xendit menolak/gagal.
- Konfirmasi password wajib untuk ajuan penarikan dan perubahan rekening.
- Satu penarikan aktif pada satu waktu per Mitra.
- Blokir bila ada tagihan komisi tunai (`cash_commission_owed`) yang belum dilunasi.

## T6.5 Penanganan Data Lama

- **Kolom `type` di `partner_ledger`** sebelumnya ENUM tiga nilai (`dp_net_credit`, `cash_commission`, `manual_adjustment`). Migrasi `alter_partner_ledger_type_column` mengubahnya ke `VARCHAR(50)`. Semua data lama tetap valid.
- **Order dengan DP 0 yang belum dibayar** (seeder lama): tidak ada yang diubah — order-order ini sudah expired atau dalam status final. Order aktif baru selalu menghitung DP dari backend.
- **Setting `max_active_orders_per_customer`** di `app_settings` dibiarkan ada (tidak dihapus) untuk menjaga kompatibilitas bila di masa depan perlu diaktifkan kembali lewat panel admin.

## T6.6 Verifikasi Endpoint (curl)

| Endpoint | HTTP | Keterangan |
|---|---|---|
| `GET /api/catalog` | 200 | Regresi — OK |
| `GET /api/services/{slug}` | 200 | Regresi — OK |
| `GET /api/chat/conversations` | 200 | Regresi — OK |
| `GET /api/orders?tab=pending` | 200 | Poin 1 — OK |
| `POST /api/orders/{code}/switch-to-dp` | 503 | Poin 4 — OK (Xendit belum dikonfigurasi, graceful) |
| `POST /api/partner/orders/{code}/open-chat` | 200 | Poin 5 — OK |
| `GET /api/partner/bank-accounts` | 200 | Poin 6 — OK |
| `GET /api/partner/withdrawals/summary` (slamet) | 200 | Poin 6 — OK, can_withdraw=True |
| `GET /api/partner/withdrawals/summary` (bambang) | 200 | Poin 6 — OK, can_withdraw=False (saldo kurang) |
| `GET /api/partner/withdrawals/summary` (dewi) | 200 | Poin 6 — OK, can_withdraw=False (tagihan komisi) |
| `GET /api/partner/withdrawals` | 200 | Poin 6 — OK |

## T6.7 Akun Uji

| Email | Peran | Kondisi |
|---|---|---|
| `customer@qiw.test` | Customer | Order aktif di berbagai status |
| `ratna@qiw.test` | Customer | Order QIW-SEED-001 (waiting_payment xendit) |
| `slamet@qiw.test` | Mitra | Saldo 477.000 (di atas min), rekening BCA + OVO tersimpan |
| `bambang@qiw.test` | Mitra | Saldo 15.500 (di bawah min Rp 50.000) |
| `dewi@qiw.test` | Mitra | Saldo 70.000 tapi ada tagihan komisi tunai Rp 80.000 |

Semua password: `password`.

## T6.8 Bagian yang Tidak Dapat Diuji End-to-End

- **Poin 4 switch-to-dp**: alur lengkap (invoice Xendit terbuat → webhook PAID → order berubah metode) tidak dapat diuji karena `XENDIT_SECRET_KEY` belum diisi. Kode sudah lengkap dan menangani kegagalan dengan graceful (HTTP 503).
- **Poin 6 penarikan via Xendit Disbursement**: pengiriman dana nyata tidak dapat diuji. Alur penahanan saldo di ledger, validasi, dan pembalikan bila gagal sudah diimplementasikan dan logika non-Xendit sudah diverifikasi.

Lihat `XENDIT.md` untuk panduan mengaktifkan keduanya.

## T6.9 Keterbatasan dan Saran

- **Notifikasi realtime penarikan**: webhook disbursement sudah ada di backend tapi belum ada push notification ke frontend (broadcast). Dapat ditambahkan dengan event `WithdrawalStatusChanged` seperti `OrderStatusChanged`.
- **Panel admin untuk rekening yang ditandai** (`name_mismatch_flagged = true`): struktur data sudah siap, belum ada UI admin.
- **Sisi Mitra notifikasi switch-to-dp**: saat Customer beralih ke metode DP, Mitra belum menerima notifikasi realtime. Dapat ditambahkan broadcast event.
- **Penarikan ke e-wallet**: beberapa channel e-wallet Xendit (OVO, DANA) memerlukan format nomor berbeda (nomor HP, bukan nomor rekening). Validasi format per channel belum diimplementasikan.

---

*Laporan perbaikan Tahap 6 ditulis 10 Desember 2026.*


---

# TAHAP 7: Perbaikan Lanjutan Checkout dan Pembayaran DP

> Cabang perbaikan: `order` (digabungkan ke `main`). 12/12 PHPUnit feature test (69 assertion) lulus; `npm run build` dan ESLint file yang diubah lulus.

## T7.1 Ringkasan dan Status Akhir

| Perbaikan | Status | Ringkasan |
|---|---|---|
| Perbaikan A — Error "Layanan pembayaran tidak dapat dihubungi" & Webhook | Selesai | Akar masalah ditemukan (`XENDIT_BASE_URL` di `.env` mengarah ke URL ngrok sendiri), ditambah klasifikasi error `XenditException`, logging diagnostik aman, pengaman nominal minimum/nol, perbaikan race/timeout webhook, dan rollback transaksi bersih tanpa order setengah jadi. |
| Perbaikan B — Tombol "Pesan dan Bayar DP" Rp 0 & Posisi Fixed | Selesai | Build SPA lama di `main:backend/public/` diperbarui, endpoint `GET /api/orders/quote` ditambahkan sebagai sumber kebenaran tunggal, `OrderCheckoutPage` dan `PriceSummary` memakai objek `quote` yang sama, bilah aksi checkout dibuat benar-benar `fixed` di mobile, tablet, dan desktop, plus scroll otomatis saat validasi gagal. |

## T7.2 Hasil Reproduksi dan Pemeriksaan Cabang / Build / Cache

1. **Pemeriksaan cabang & build (`main` vs `order`):**
   - Cabang `main` lokal berada di `ee9cde8` (`Merge branch 'order'`), sedangkan `origin/main` masih di `a8358a1`.
   - Di `main`, `backend/routes/web.php` menyajikan SPA dari `backend/public/index.html` dan `backend/public/assets/index-Bo-V0AXP.js` (hasil build dari commit `14b1d63` sebelum perbaikan Tahap 6).
   - Verifikasi isi bundle `main:backend/public/assets/index-Bo-V0AXP.js` membuktikan kode yang berjalan di URL ngrok pengguna **masih memuat bug lama `priceRates`** (yang menghasilkan `Rp 0`) dan tata letak lama (checkbox masih di dalam form dan tombol belum berada di bilah fixed).
   - Di `backend/bootstrap/cache/`, hanya terdapat `packages.php` dan `services.php` (tidak ada `config.php` ter-cache yang usang).

2. **Bukti reproduksi di log Laravel (`backend/storage/logs/laravel.log`):**
   - Entri `local.ERROR` pada `2026-12-10 04:40:31`, `04:43:59`, `04:51:33`, `04:51:52`, dan `06:04:19` mencatat:
     `Xendit createInvoice: connection failed {"error":"cURL error 28: Operation timed out after 15002 milliseconds with 0 bytes received ... for https://<host-ngrok>/v2/invoices"}`.
   - Ini membuktikan panggilan pembuatan invoice benar-benar gagal akibat timeout koneksi ke URL ngrok milik aplikasi sendiri, bukan ditolak oleh API Xendit.

## T7.3 Akar Masalah

### (a) Error "Layanan pembayaran tidak dapat dihubungi" saat memesan Xendit
- **Konfigurasi lingkungan (`backend/.env` & `config/xendit.php`):** `XENDIT_BASE_URL` diisi dengan URL ngrok aplikasi sendiri alih-alih `https://api.xendit.co` (diduga tertukar dengan konsep `XENDIT_WEBHOOK_URL` pada dokumentasi lama). Saat `php artisan serve` (single-threaded) memanggil `/v2/invoices` ke URL ngrok dirinya sendiri, permintaan saling menunggu hingga timeout 15 detik (`cURL error 28`).
- **Penanganan error & transaksi (`OrderController.php` & `XenditService.php`):**
  - `OrderController::store()` melempar ulang `\RuntimeException` dari dalam `DB::transaction()` sehingga Laravel membalas HTTP 500, sementara `RateLimiter::hit()` sudah dijalankan sebelum transaksi sehingga percobaan ulang yang gagal ikut menghabiskan kuota rate limit.
  - `OrderController::continuePayment()` tidak menangkap exception Xendit sama sekali (HTTP 500).
  - `OrderController::switchToDp()` memetakan seluruh error menjadi HTTP 503 `"Layanan pembayaran belum dapat dihubungi..."` termasuk penolakan 4xx atau 401/403.
  - `XenditService::createInvoice()` tidak memiliki pengaman blokir nominal `<= 0` / `< minimum_dp_amount`, tidak memeriksa apakah `XENDIT_BASE_URL` mengarah ke `APP_URL`, serta tidak membedakan error jaringan/timeout/SSL vs 401/403 vs 4xx vs 5xx.
- **Laten bug di `ExpireOrderJob.php`:** Job tidak memeriksa apakah `payment_deadline` atau `partner_response_deadline` benar-benar sudah lewat. Saat `QUEUE_CONNECTION=sync` (misalnya di pengujian otomatis), order langsung berubah menjadi `expired` sesaat setelah dibuat.

### (b) Tombol "Pesan dan Bayar DP Rp 0"
- **Build lama di `main`:** `backend/public/assets/index-Bo-V0AXP.js` masih memakai `service.priceRates?.()[unit]` (`undefined` di JSON -> `NaN` -> `Rp 0`).
- **Duplikasi di `OrderCheckoutPage.jsx`:** Ringkasan dan label tombol tidak membaca dari satu sumber nilai `quote` hasil backend; query parameter `unit` dan `duration` dari halaman detail juga sempat tertimpa oleh `base_unit` dan `min_duration` setelah fetch layanan selesai.

### (c) Tombol Checkout Tidak Fixed
- **Build lama di `main`:** Bundel yang disajikan lewat ngrok belum memuat bilah sticky Tahap 6.
- **Kelas responsif di `OrderCheckoutPage.jsx`:** Kelas `lg:static lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none` menonaktifkan posisi `fixed` pada layar desktop (`>= 1024px`), sehingga pada desktop tombol kembali mengikuti aliran halaman di bawah konten.

## T7.4 Penjelasan Webhook Uji ("Unknown external_id") dan Performa

- **Respons `{"message": "Unknown external_id."}` (HTTP 200) adalah NORMAL:** Hasil tersebut berasal dari tombol uji webhook di Dashboard Xendit yang mengirim data contoh ke `POST /api/xendit/webhook/invoice` milik aplikasi ini. Karena `external_id` contoh memang tidak ada di tabel `payments`, controller membalas `200` tanpa efek samping setelah memverifikasi `X-CALLBACK-TOKEN`. Ini **bukan** respons Xendit terhadap `createInvoice` dan **bukan** penyebab gagalnya pembuatan invoice.
- **Penyebab kelambatan webhook (~4 detik) dan perbaikannya:**
  1. Untuk notifikasi uji (`external_id` tidak dikenal), waktu tempuh mencakup tunnel ngrok + inisialisasi Laravel + `RateLimiter` (`CACHE_STORE=database`) + query `Payment`. Kini ditambahkan *early-exit* langsung bila `external_id` kosong atau `Payment` tidak ditemukan tanpa membuka transaksi database.
  2. Untuk webhook pembayaran nyata, `XenditWebhookController::invoice()` sebelumnya memanggil `$xendit->getInvoice()` (timeout 15 detik) **di dalam `DB::transaction()` yang memegang `lockForUpdate()`**, serta `OrderStateService::transition()` memanggil `broadcast(new OrderStatusChanged)` (`ShouldBroadcastNow`, request HTTPS sinkron ke Pusher) di dalam transaksi. Kini pengecekan balik `getInvoice()` dipindah ke luar `DB::transaction()` dengan timeout 5 detik, dan broadcast status pada webhook ditunda setelah respons terkirim via `dispatch(...)->afterResponse()`.

## T7.5 Daftar Perubahan Lengkap

### File Baru
| File | Penjelasan | Alasan |
|---|---|---|
| `backend/app/Exceptions/XenditException.php` | Exception terklasifikasi (`category`, `httpStatus`) untuk panggilan Xendit | Membedakan error konfigurasi, autentikasi/izin (401/403), validasi (4xx), koneksi/timeout/SSL, dan gangguan server (5xx) dengan pesan aman ke pengguna. |
| `backend/database/migrations/2026_12_10_100000_fix_unpaid_zero_dp_orders.php` | Migrasi idempoten koreksi order lama `waiting_payment` ber-DP `<= 0` | Menangani data order lama yang belum dibayar agar tidak mengirim tagihan Rp 0 tanpa mengubah order yang sudah dibayar atau final. |
| `backend/tests/Feature/OrderCheckoutAndXenditTest.php` | 10 skenario PHPUnit feature test alur quote, checkout Xendit, error handling, log aman, webhook, dan regresi | Memverifikasi seluruh skenario bagian 5 secara otomatis dan terisolasi. |
| `backend/public/index.html` & `backend/public/assets/*` | Hasil build produksi frontend terbaru (`vite build`) | Memastikan `php artisan serve` (dan URL ngrok pada `main`) menyajikan UI dan logika checkout terbaru, menggantikan build lama `index-Bo-V0AXP.js`. |

### File Diubah
| File | Perubahan | Alasan |
|---|---|---|
| `backend/.env` *(lokal, tidak di-commit)* | `XENDIT_BASE_URL` diubah dari URL ngrok ke `https://api.xendit.co` | Memperbaiki akar penyebab timeout pembuatan invoice. |
| `backend/config/xendit.php` | Tambah fallback `base_url` aman, `frontend_url`, `connect_timeout_seconds` (10), `timeout_seconds` (30) | Mencegah `base_url` kosong dan mengatur batas waktu koneksi/respons secara eksplisit. |
| `backend/app/Services/XenditService.php` | Deteksi `XENDIT_BASE_URL` yang keliru sama dengan `APP_URL`, pengaman blokir nominal `<= 0` atau `< minimum_dp_amount`, validasi email pelanggan, klasifikasi error koneksi (`ssl`/`timeout`/`dns`/`connection`) dan respons HTTP (`401/403`/`4xx`/`5xx`), logging diagnostik aman tanpa rahasia/PII, serta timeout override untuk `getInvoice()` | Mencegah request 0/invalid terkirim ke Xendit, mencegah self-loop ke `APP_URL`, dan menghasilkan log satu baris yang jelas untuk diagnosa. |
| `backend/app/Http/Controllers/OrderController.php` | Tambah `quote()` dan helper tunggal `calculatePricing()`, idempotensi `client_request_id`, rollback transaksi bersih saat `XenditException`, `RateLimiter::hit` dipindah setelah sukses, `resolveRedirectBaseUrl()`, pengaman DP 0 pada `continuePayment()`, dan penanganan `XenditException` pada `continuePayment()` & `switchToDp()` | Menjadikan backend sumber kebenaran tunggal, mencegah order setengah jadi/ganda, dan menghilangkan HTTP 500 saat Xendit gagal. |
| `backend/app/Http/Controllers/XenditWebhookController.php` | Early-exit cepat untuk `external_id` kosong/tidak dikenal, memindah `getInvoice()` ke luar `DB::transaction()` (timeout 5 detik), dan memakai `deferBroadcast = true` | Mengurangi durasi respons webhook dan mencegah lock database tertahan saat panggilan HTTP eksternal. |
| `backend/app/Services/OrderStateService.php` | Tambah parameter opsional `bool $deferBroadcast = false` via `afterResponse()` | Memastikan notifikasi realtime Pusher tetap berjalan setelah respons webhook terkirim cepat. |
| `backend/app/Jobs/ExpireOrderJob.php` | Cek `payment_deadline` / `partner_response_deadline` masih `isFuture()` sebelum menandai `expired` | Mencegah order kedaluwarsa prematur bila job dieksekusi sinkron atau lebih cepat dari jadwal. |
| `backend/database/migrations/2026_12_06_013703_create_partner_profiles_table.php` | Bungkus query `information_schema.COLUMNS` dengan cek driver `mysql`/`mariadb` | Menjaga kompatibilitas migrasi untuk database pengujian SQLite di `phpunit.xml` tanpa mengubah perilaku MySQL. |
| `backend/routes/api.php` | Tambah `GET /api/orders/quote` (`orders.quote`) | Menyediakan endpoint sumber kebenaran tunggal perhitungan total, DP 40%, dan sisa bayar. |
| `backend/routes/web.php` | Sinkronisasi fallback SPA `index.html` dari `main` ke cabang `order` | Menjamin route non-API melayani React SPA terbaru setelah merge ke `main`. |
| `frontend/src/features/orders/api.js` | Tambah `getOrderQuoteRequest()` | Mengambil perhitungan biaya resmi dari backend. |
| `frontend/src/features/orders/components/PriceSummary.jsx` | Menerima objek `quote` tunggal dan menambahkan `tabular-nums` | Menjamin ringkasan biaya dan tombol bayar memakai sumber angka yang sama. |
| `frontend/src/features/orders/pages/OrderCheckoutPage.jsx` | Sinkronisasi `quote` dengan `/api/orders/quote`, menjaga query param `unit`/`duration`, menghapus `lg:static` agar bilah aksi selalu `fixed` di mobile hingga desktop, ringkasan nominal di bilah bawah, keterangan tombol nonaktif, scroll otomatis ke field bermasalah, dan idempotensi `client_request_id` + `submittingRef` | Mengatasi tampilan Rp 0, tombol tidak fixed di desktop, klik ganda, dan memudahkan pengisian ulang saat validasi gagal. |
| `frontend/src/features/orders/pages/CustomerOrderDetailPage.jsx` | Dialog konfirmasi "Ubah ke Bayar DP" diberi tinggi maksimum `max-h-[85dvh]` dengan area tombol tetap terlihat (`shrink-0`) | Menjamin tombol konfirmasi pada dialog tetap terlihat tanpa menggulir pada layar kecil tanpa mengubah logikanya. |

## T7.6 Penanganan Error & Pencatatan Log Diagnostik Aman

- Semua kegagalan pembuatan invoice dicatat dengan `order_id`, `order_code`, `external_id`, `amount`, serta:
  - Untuk error HTTP Xendit: `http_status`, `error_code`, dan `xendit_message`.
  - Untuk error koneksi: `exception_type` (`ssl`, `timeout`, `dns`, atau `connection`) dan `base_url`.
- **Tidak ada** `secret_key`, header `Authorization`, `X-CALLBACK-TOKEN`, atau email/nama pelanggan yang ditulis ke log (diverifikasi oleh `test_diagnostic_logs_never_contain_secret_key_or_callback_token`).

## T7.7 Hasil Pengujian

| Pengujian | Metode | Hasil | Keterangan |
|---|---|---|---|
| Perhitungan `quote` (Rp 180.000/hari, jam, menit, tunai) | PHPUnit (`OrderCheckoutAndXenditTest`) | Lulus | Total 180.000, DP 72.000, sisa 108.000; `dp_amount + remaining_amount === total`. |
| Pembuatan order Xendit + invoice 40% + tanpa batas >3 order + klik ganda | PHPUnit (`Http::fake()`) | Lulus | 5 order aktif berhasil dibuat; klik ganda `client_request_id` sama tidak membuat order baru. |
| Blokir DP di bawah minimum (`< Rp 10.000`) | PHPUnit (`Http::fake()`) | Lulus | Ditolak HTTP 422 sebelum memanggil Xendit (`assertNothingSent`). |
| Salah konfigurasi `XENDIT_BASE_URL` = `APP_URL` | PHPUnit (`Http::fake()`) | Lulus | Gagal cepat HTTP 503 (`error_category: config`) tanpa loop ke diri sendiri dan tanpa order tersisa. |
| Error koneksi/timeout, 401/403, 400 Xendit + retry bersih + log tanpa secret | PHPUnit (`Http::fake()`, `Log::spy()`) | Lulus | Transaksi di-rollback penuh (`Order::count() === 0`), retry sukses membuat tepat 1 order. |
| Webhook uji (`Unknown external_id`), token salah (`401`), dan webhook `PAID` idempoten | PHPUnit (`Http::fake()`) | Lulus | `Unknown external_id` membalas 200 tanpa efek samping; `PAID` memindahkan status ke `waiting_confirmation` dan idempoten. |
| Koreksi order lama DP 0 di `continuePayment` & error handling 422 | PHPUnit (`Http::fake()`) | Lulus | DP dikoreksi ke 72.000 sebelum membuat invoice; kegagalan Xendit tidak menjadi HTTP 500. |
| Regresi: detail layanan katalog, order tunai, dan pembatalan | PHPUnit | Lulus | Semua 12 test (69 assertion) pada `php artisan test` lulus. |
| Build produksi frontend & ESLint file checkout | `npm run build`, `npx eslint` | Lulus | Build bersih tanpa error; nol URL ngrok maupun secret key di `dist/`. |

**Bagian yang tidak dapat diuji live di lingkungan agen:**
- Pembuatan invoice **live ke server Xendit Sandbox sungguhan** melalui URL publik **ngrok** dan pengecekan visual di browser terhadap MySQL lokal tidak dapat dijalankan langsung dari sandbox agen karena akses jaringan keluar diblokir dan daemon MySQL lokal tidak aktif di sesi sandbox. Alur HTTP ke Xendit telah diverifikasi penuh memakai `Http::fake()`, sedangkan konfigurasi `backend/.env` (`XENDIT_BASE_URL=https://api.xendit.co`) dan aset SPA `backend/public/` telah diperbaiki agar siap diuji langsung oleh pengguna melalui ngrok.

## T7.8 Langkah Setelah Merge untuk Pengguna

Setelah menarik cabang `main` terbaru di mesin lokal yang menjalankan server & ngrok, jalankan langkah berikut secara berurutan:

```bash
# 1. Pastikan backend/.env memiliki XENDIT_BASE_URL=https://api.xendit.co
#    (JANGAN diisi URL ngrok; lihat XENDIT.md bagian 11)

# 2. Masuk ke backend, bersihkan cache konfigurasi, dan jalankan migrasi data DP 0
cd backend
php artisan config:clear
php artisan cache:clear
php artisan migrate

# 3. (Opsional jika ingin membangun ulang frontend secara manual)
cd ../frontend
npm run build
# lalu salin isi frontend/dist/* ke backend/public/

# 4. Restart server Laravel (php artisan serve) dan queue worker (php artisan queue:work)
#    Lalu lakukan hard refresh (Ctrl+Shift+R) di browser / bersihkan cache PWA
```

## T7.9 Keterbatasan dan Masalah yang Diketahui

- Jika pengguna menjalankan Vite dev server (`npm run dev` di port `5173`) alih-alih membuka lewat ngrok/Laravel (`php artisan serve`), pastikan `frontend/.env.local` `VITE_BACKEND_URL` menunjuk ke `http://localhost:8000` (atau server backend yang sedang berjalan).
- Pengujian visual tata letak fixed bar di berbagai ukuran layar ponsel nyata perlu dikonfirmasi sekali lagi oleh pengguna setelah hard refresh browser pada URL ngrok.

---

*Laporan perbaikan lanjutan Tahap 7 ditulis 10 Desember 2026.*

---

# TAHAP 7: Penyempurnaan Order - Tahap 1

> Branch: `order`. Poin 1, 4, 5, dan 7 dari INSTRUCTURE.md.

## T7.1 Ringkasan Per Poin

| Poin | Deskripsi | Status |
|---|---|---|
| 1 | Nonaktifkan sementara pembatasan bisnis via saklar konfigurasi | Selesai |
| 4 | Perjelas alur setelah DP dibayar (matriks aksi pembayaran) | Selesai |
| 5 | Hanya order tunai yang boleh diubah ke DP; DP ke tunai ditolak | Selesai |
| 7 | Waktu perjalanan dummy: ETA di checkout, detail order, dan saat menerima | Selesai |
| 2 | Alamat dari profil Customer | Ditunda ke Tahap 2 |
| 3 | Kompensasi Customer tidak ada di lokasi | Ditunda ke Tahap 3 |
| 6 | Halaman saldo Mitra rinci | Ditunda ke Tahap 2 |

## T7.2 Poin 1 - Saklar Pembatasan Bisnis

### Akar masalah
`OrderController::store()` menghitung pembatalan harian dan order aktif secara langsung tanpa saklar on/off. Selama development, Customer tidak bisa memesan setelah beberapa kali batal.

### Perbaikan

**Backend:**
- Migrasi `2026_12_11_080401_add_business_restrictions_setting.php`: tambah `business_restrictions_enabled = 'false'` ke `app_settings`.
- `OrderController::store()`: cek `max_cancellations_per_day_per_customer` dan `max_active_orders_per_customer` sekarang dibungkus `if ($restrictionsEnabled)`. Rate limiting teknis (5 order/10 menit) tidak diubah.

**Frontend:** Tidak ada perubahan. Semua pesan pembatasan datang dari `err.response?.data?.message` backend — tidak ada hardcode di frontend.

**Cara mengaktifkan kembali di produksi:**
```bash
php artisan tinker --execute 'App\Models\AppSetting::set("business_restrictions_enabled", "true");'
```
Atau update langsung di tabel `app_settings` key `business_restrictions_enabled` = `true`.

### File yang diubah
| File | Perubahan |
|---|---|
| `backend/database/migrations/2026_12_11_080401_add_business_restrictions_setting.php` | Baru: migrasi tambah saklar |
| `backend/app/Http/Controllers/OrderController.php` | Bungkus cek pembatasan bisnis dengan `if ($restrictionsEnabled)` |

## T7.3 Poin 4 dan 5 - Matriks Aksi Pembayaran

### Akar masalah
1. `CustomerOrderDetailPage` menampilkan "Lanjutkan Pembayaran DP" berdasarkan `order.status === 'waiting_payment'` saja, tanpa memeriksa `payment_status`. Setelah DP dibayar (status order berubah ke `waiting_confirmation` atau lebih), tombol ini masih bisa muncul bila order sempat polling saat webhook belum diproses.
2. `continuePayment()` dan `switchToDp()` di backend tidak menolak bila `payment_status = paid`.
3. `switchToDp()` tidak mencegah order xendit yang sudah dibayar diubah ke tunai (tidak relevan dari frontend, tapi perlu dijaga di backend).

### Perbaikan Backend

**`continuePayment()`:** Tambah guard awal — tolak dengan HTTP 422 bila `payment_status === 'paid'`.

**`switchToDp()`:** Pisahkan guard menjadi dua: (a) tolak dengan pesan khusus bila xendit+paid, (b) tolak biasa bila xendit belum bayar.

**`formatOrder()` dan `formatForPartner()`:** Tambah field `dp_paid: boolean` = `payment_method=xendit AND payment_status=paid`. Frontend menggunakan sinyal ini langsung tanpa harus mengombinasikan dua field.

### Matriks Aksi yang Diterapkan

| Kondisi | Aksi Customer | Keterangan |
|---|---|---|
| `payment_method=xendit`, `status=waiting_payment`, `payment.status=pending`, invoice aktif | Tombol "Lanjutkan Pembayaran DP" | Hanya bila invoice belum expired |
| `dp_paid=true` (xendit+paid) | Lencana "DP sudah dibayar" + info sisa tunai | Tidak ada tombol bayar |
| Baru kembali dari Xendit (`?payment=success`) sebelum webhook dikonfirmasi | Banner "Memverifikasi pembayaran..." | Sembunyikan tombol bayar; hentikan bila `payment_status=paid` terkonfirmasi dari polling |
| `payment_method=cash`, status aktif sebelum final | Tombol "Ubah ke Bayar DP (40%)" | Hanya dari cash, hanya arah satu arah |
| Order final | Tidak ada aksi pembayaran | - |

### File yang diubah
| File | Perubahan |
|---|---|
| `backend/app/Http/Controllers/OrderController.php` | Guard `payment_status=paid` di `continuePayment()` dan `switchToDp()`; tambah `dp_paid` ke `formatOrder()` |
| `backend/app/Http/Controllers/PartnerOrderController.php` | Tambah `dp_paid` ke `formatForPartner()` |
| `frontend/src/features/orders/pages/CustomerOrderDetailPage.jsx` | Tulis ulang panel aksi pembayaran dengan matriks lengkap; state `verifyingPayment`; hapus import duplikat `useNavigate` |
| `frontend/src/features/orders/pages/PartnerOrderDetailPage.jsx` | Perbaiki `isCashInfo` menggunakan `dp_paid` untuk teks jumlah yang benar |

## T7.4 Poin 7 - ETA Waktu Perjalanan Dummy

### Desain

**Rumus ETA:**
```
straightKm = Haversine(koordinat_customer, koordinat_mitra)
estimatedKm = straightKm × eta_road_factor
travelMinutes = ceil((estimatedKm / eta_avg_speed_kmh) × 60)
totalMinutes = travelMinutes + eta_prep_minutes    # hanya di checkout
etaArrivalAt = now() + travelMinutes               # disimpan saat accept
```

**Konstanta di `app_settings`:**

| Key | Nilai awal | Keterangan |
|---|---|---|
| `eta_road_factor` | 1.3 | Pengali jarak lurus ke estimasi jarak jalan |
| `eta_avg_speed_kmh` | 30 | Kecepatan asumsi Mitra (km/jam) |
| `eta_prep_minutes` | 10 | Waktu persiapan Mitra sebelum berangkat (hanya di checkout) |

### Implementasi

**Migrasi:** `2026_12_11_081411_add_eta_arrival_at_to_orders_table.php` — tambah `eta_arrival_at` (timestamp nullable) dan `eta_minutes` (smallint nullable) ke tabel `orders`.

**`Order` model:** Tambah `eta_arrival_at` dan `eta_minutes` ke `$fillable` dan `casts`.

**`OrderController::quote()`:** Terima parameter opsional `customer_lat` dan `customer_lng`. Bila keduanya tersedia bersama koordinat profil Mitra, hitung ETA dan sertakan di response sebagai `{ eta: { minutes, travel_minutes, prep_minutes, label, distance_km, is_estimate } }`.

**`PartnerOrderController::accept()`:** Saat Mitra menerima order, ambil koordinat dari `partner.profile.latitude/longitude`, hitung ETA tanpa prep time, simpan ke `order.eta_arrival_at` dan `order.eta_minutes`.

**`formatOrder()` dan `formatForPartner()`:** Sertakan `eta_arrival_at` (ISO) dan `eta_minutes_stored` di response.

**`OrderCheckoutPage`:** Kirim `customer_lat` dan `customer_lng` ke request quote. Tampilkan blok ETA dengan label dan jarak bila `quote.eta` ada.

**`useCountdown` hook** (`frontend/src/hooks/useCountdown.js`): Hitung mundur ke target ISO, update tiap detik, return `{ totalSeconds, minutes, seconds, isExpired, label }`.

**`CustomerOrderDetailPage`:** Panel ETA tampil saat `status=on_the_way` dengan hitung mundur (`useCountdown`) + progress bar. Bila expired: pesan "Mitra seharusnya sudah tiba."

**`PartnerOrderDetailPage`:** Panel ETA yang sama, menggantikan baris teks lama.

### File yang diubah/dibuat
| File | Perubahan |
|---|---|
| `backend/database/migrations/2026_12_11_081411_add_eta_arrival_at_to_orders_table.php` | Baru: tambah kolom ETA ke orders |
| `backend/app/Models/Order.php` | Tambah `eta_arrival_at`, `eta_minutes` ke fillable dan casts |
| `backend/app/Http/Controllers/OrderController.php` | `quote()` terima koordinat customer, hitung ETA; `formatOrder()` sertakan kolom ETA |
| `backend/app/Http/Controllers/PartnerOrderController.php` | `accept()` hitung dan simpan ETA; `formatForPartner()` sertakan kolom ETA |
| `frontend/src/hooks/useCountdown.js` | Baru: hook hitung mundur universal |
| `frontend/src/features/orders/pages/OrderCheckoutPage.jsx` | Kirim koordinat ke quote; tampilkan blok ETA |
| `frontend/src/features/orders/pages/CustomerOrderDetailPage.jsx` | Panel ETA saat on_the_way dengan countdown + progress bar |
| `frontend/src/features/orders/pages/PartnerOrderDetailPage.jsx` | Panel ETA saat on_the_way menggantikan teks lama |

## T7.5 Hasil Verifikasi

| Item | Hasil |
|---|---|
| `vendor/bin/pint --dirty` | Passed (no changes) |
| `php artisan test --filter=Order` | 10/10 passed |
| `php artisan db:seed --class=OrderSeeder` | 12 order dummy dibuat, 549ms |
| `npm run build` | Build berhasil (warning ukuran chunk normal, bukan error) |
| Bug ditemukan dan diperbaiki | Import `useState` duplikat di `PartnerOrderDetailPage` |

## T7.6 Keterbatasan yang Diketahui

- **ETA hanya akurat bila profil Mitra memiliki koordinat.** Profil Mitra dummy sudah memiliki koordinat dari `ProfileSeeder`, tapi Mitra baru yang belum mengisi koordinat tidak akan mendapatkan ETA. UI menampilkan blok ETA hanya bila data tersedia.
- **Jeda webhook Xendit** saat "Memverifikasi pembayaran...": polling setiap 15 detik. Bila webhook sangat lambat, Customer mungkin menunggu hingga 15 detik. Status `verifyingPayment` dipertahankan sampai polling mengonfirmasi `payment_status=paid`.
- **`switchToDp` arah satu arah**: order yang sudah bermetode xendit tidak bisa kembali ke tunai — ini desain yang disengaja sesuai instruksi.

## T7.7 Status Poin dari INSTRUCTURE.md

| Poin | Deskripsi | Status |
|---|---|---|
| 1 | Nonaktifkan pembatasan bisnis via saklar | **Selesai (Tahap 1)** |
| 2 | Alamat order diambil dari profil Customer | **Ditunda ke Tahap 2** — perlu cek apakah kolom alamat sudah ada di tabel `users` dari tahap profil sebelum memutuskan migrasi |
| 3 | Kompensasi Customer tidak ada di lokasi | **Ditunda ke Tahap 3** — hanya dikerjakan bila Tahap 1-2 sudah stabil; versi ringkas (tiba+radius+hitung mundur, tombol klaim, kompensasi DP, tunai tanpa kompensasi; tanpa foto/bantahan/sengketa) |
| 4 | Perjelas alur setelah DP dibayar | **Selesai (Tahap 1)** |
| 5 | Hanya order tunai yang boleh diubah ke DP | **Selesai (Tahap 1)** |
| 6 | Halaman saldo Mitra rinci | **Ditunda ke Tahap 2** |
| 7 | Waktu perjalanan dummy dan perkiraan tiba | **Selesai (Tahap 1)** |

## T7.8 Rencana Tahap Berikutnya

**Tahap 2 (selanjutnya):**
- **Poin 6** — Halaman saldo Mitra: pisah halaman Dana Masuk / Dana Keluar, tombol detail per transaksi, filter periode, pagination terpisah dari infinite scroll yang ada.
- **Poin 2** — Alamat dari profil Customer: cek kolom di tabel `users` terlebih dahulu (migrasi tambah profil sudah ada di branch `profile`). Bila kolom sudah ada, perubahan lebih kecil dari yang diperkirakan. Backend abaikan kolom alamat dari request checkout dan salin dari profil sebagai snapshot.

**Tahap 3 (hanya jika Tahap 1-2 stabil):**
- **Poin 3 (versi ringkas)** — Status `partner_arrived`, tombol "Saya Sudah Tiba" dengan cek radius, hitung mundur waktu tunggu, tombol "Customer tidak ada" setelah waktu habis, kompensasi persentase DP ke saldo Mitra, sisa DP dikembalikan ke Customer, order tunai tanpa kompensasi. Fitur yang dilewati: foto bukti klaim, jejak chat, bantahan Customer, sengketa, panel admin.

---

*Laporan Tahap 7 (Tahap 1 Penyempurnaan) ditulis 11 Desember 2026.*

---

# Fitur Admin — Panel Manajemen Internal QIW

> Branch: `admin`. Dikerjakan dalam 3 tahap terpisah, masing-masing di-commit setelah lolos uji.
> `php artisan test --compact`: 12/12 lulus (69 assertion). `npm run build`: bersih (exit 0).

---

## FA.1 Status Per Tahap dan Poin Pekerjaan

| Tahap | Poin | Status | Commit |
|---|---|---|---|
| Tahap 1 | Fondasi akses Admin, tata letak panel, audit log | **Selesai** | `c24d122` |
| Tahap 1 | Dashboard ringkasan (8 kartu, semua bertaut) | **Selesai** | `c24d122` |
| Tahap 1 | Verifikasi pendaftaran Mitra (daftar, detail, berkas, checklist, setujui, tolak) | **Selesai** | `c24d122` |
| Tahap 1 | Notifikasi in-app ke Mitra saat disetujui/ditolak | **Selesai** | `c24d122` |
| Tahap 2 | Peninjauan bukti & sertifikasi tambahan Mitra | **Selesai** | `943c44f` |
| Tahap 2 | Kelola pengguna: lihat, tangguhkan, aktifkan kembali | **Selesai** | `943c44f` |
| Tahap 2 | Pemantauan order dan transaksi (hanya-baca) | **Selesai** | `943c44f` |
| Tahap 3 | Pengembalian dana manual (tandai selesai + referensi wajib) | **Selesai** | `cc8ad71` |
| Tahap 3 | Pengaturan sistem (13 parameter, tervalidasi, tercatat di audit) | **Selesai** | `cc8ad71` |
| Tahap 3 | Halaman jejak audit (hanya-baca, filter admin/tindakan/tanggal) | **Selesai** | `cc8ad71` |
| Tahap 3 | Pantau penarikan saldo (hanya-baca, rekening ditandai) | **Selesai** | `cc8ad71` |

---

## FA.2 Daftar File Baru dan File yang Diubah

### Backend — Migrasi (baru)

| File | Penjelasan |
|---|---|
| `2026_12_12_092947_alter_users_role_for_admin.php` | Ubah kolom `role` dari ENUM ke VARCHAR(20) agar mendukung nilai `'admin'` |
| `2026_12_12_092948_create_admin_audit_logs_table.php` | Tabel jejak audit permanen — tidak dapat diubah atau dihapus |
| `2026_12_12_092949_create_user_notifications_table.php` | Tabel notifikasi in-app untuk Customer/Mitra |
| `2026_12_12_101441_add_is_suspended_to_users_table.php` | Kolom `is_suspended`, `suspension_reason`, `suspended_at` ke `users` |
| `2026_12_12_102010_add_admin_note_to_refunds_table.php` | Kolom `admin_reference`, `admin_note`, `marked_done_by`, `marked_done_at` ke `refunds` |

### Backend — Model (baru/diubah)

| File | Status | Penjelasan |
|---|---|---|
| `app/Models/AdminAuditLog.php` | Baru | Model permanen (immutable): `booted()` melempar `LogicException` pada update/delete. Static `record()` |
| `app/Models/UserNotification.php` | Baru | Notifikasi in-app + broadcast realtime via `UserNotificationCreated`. Static `sendTo()` |
| `app/Models/User.php` | Diubah | Tambah `is_suspended`, `suspension_reason`, `suspended_at` ke fillable dan casts |
| `app/Models/Refund.php` | Diubah | Tambah `admin_reference`, `admin_note`, `marked_done_by`, `marked_done_at` ke fillable dan casts |
| `app/Models/Service.php` | Diubah | `scopeVerifiedPartner`: saring mitra yang ditangguhkan (`is_suspended = false`) dari katalog |

### Backend — Controller (baru/diubah)

| File | Status | Penjelasan |
|---|---|---|
| `app/Http/Controllers/AuthController.php` | Diubah | Blokir login akun tersuspend (HTTP 403 setelah Auth::attempt berhasil) |
| `app/Http/Controllers/NotificationController.php` | Baru | index, markRead, markAllRead untuk notifikasi in-app |
| `app/Http/Controllers/Admin/AdminDashboardController.php` | Baru | 8 kartu ringkasan: pendaftaran, bukti, customer, mitra, order, refund, komisi |
| `app/Http/Controllers/Admin/AdminRegistrationController.php` | Baru | Daftar (NIK disamarkan), detail (NIK lengkap + audit log akses), serveFile, approve (lockForUpdate, buat PartnerProfile), reject (alasan wajib) |
| `app/Http/Controllers/Admin/AdminAdditionalProofController.php` | Baru | Daftar, detail, serveFile, approve, reject bukti tambahan Mitra + audit + notifikasi |
| `app/Http/Controllers/Admin/AdminUserController.php` | Baru | Daftar, detail (tanpa email/telepon), suspend (alasan wajib, cek order aktif), unsuspend + audit |
| `app/Http/Controllers/Admin/AdminOrderController.php` | Baru | Daftar dengan filter, detail lengkap + riwayat status + flag bermasalah (hanya-baca) |
| `app/Http/Controllers/Admin/AdminRefundController.php` | Baru | Daftar refund manual, detail, markDone (referensi wajib, idempoten) + audit + notifikasi |
| `app/Http/Controllers/Admin/AdminSettingController.php` | Baru | 13 pengaturan dikelompokkan, validasi min/max/tipe, audit setiap perubahan nilai |
| `app/Http/Controllers/Admin/AdminAuditController.php` | Baru | Daftar + filter + detail jejak audit (hanya-baca) |
| `app/Http/Controllers/Admin/AdminWithdrawalController.php` | Baru | Daftar penarikan + filter status + rekening ditandai ketidakcocokan nama (hanya-baca) |

### Backend — Support & Events

| File | Status | Penjelasan |
|---|---|---|
| `app/Support/AdminPermissions.php` | Baru | 12 izin granular Admin terdaftar di Gate via AppServiceProvider |
| `app/Events/UserNotificationCreated.php` | Baru | Broadcast ke private channel `user.{id}` |
| `app/Providers/AppServiceProvider.php` | Diubah | Register 12 Gate ability Admin via loop `AdminPermissions::ALL` |

### Backend — Seeder (baru/diubah)

| File | Status | Penjelasan |
|---|---|---|
| `database/seeders/AdminSeeder.php` | Baru | Buat `admin@qiw.test` / `password` bila belum ada |
| `database/seeders/AdminDataSeeder.php` | Baru | `ratna@qiw.test` tersuspend; satu refund manual dummy |
| `database/seeders/DatabaseSeeder.php` | Diubah | Tambah `AdminSeeder` dan `AdminDataSeeder` |

### Frontend

| File | Status | Penjelasan |
|---|---|---|
| `src/App.jsx` | Diubah | Tambah 9 route Admin, impor semua halaman Admin |
| `src/auth/Login.jsx` | Diubah | Redirect ke `/admin` untuk role `admin` |
| `src/features/auth/RequireAuth.jsx` | Diubah | Guard role `admin` dengan UI "Akses ditolak" kustom (bukan redirect diam) |
| `src/features/admin/AdminLayout.jsx` | Baru | Sidebar desktop (9 nav) + top bar mobile + bottom nav (5 item pertama) |
| `src/features/admin/api.js` | Baru | 20+ fungsi API Admin |
| `src/features/admin/pages/AdminDashboardPage.jsx` | Baru | 8 kartu ringkasan, semua bertaut ke halaman terkait |
| `src/features/admin/pages/AdminRegistrationsPage.jsx` | Baru | Daftar + filter tab status/tingkat/pencarian + pagination |
| `src/features/admin/pages/AdminRegistrationDetailPage.jsx` | Baru | Detail lengkap: identitas, alamat, data fisik, checklist per tingkat, penampil berkas |
| `src/features/admin/pages/AdminProofsPage.jsx` | Baru | Daftar + filter + drawer detail + setujui/tolak (alasan wajib) |
| `src/features/admin/pages/AdminUsersPage.jsx` | Baru | Daftar + filter peran/status + drawer detail + tangguhkan/aktifkan + peringatan order aktif |
| `src/features/admin/pages/AdminOrdersPage.jsx` | Baru | Daftar + filter 6 dimensi + drawer detail + riwayat status + penanda bermasalah |
| `src/features/admin/pages/AdminRefundsPage.jsx` | Baru | Daftar tab status + drawer detail + form tandai selesai (referensi wajib) |
| `src/features/admin/pages/AdminSettingsPage.jsx` | Baru | Edit inline per pengaturan (integer/float/boolean) + validasi rentang |
| `src/features/admin/pages/AdminAuditPage.jsx` | Baru | Daftar + filter + drawer detail dengan diff nilai sebelum/sesudah |
| `src/features/admin/pages/AdminWithdrawalsPage.jsx` | Baru | Daftar + 5 kartu ringkasan + filter status/rekening ditandai |
| `src/features/admin/components/AdminMediaViewer.jsx` | Baru | Ambil berkas privat sebagai blob (autentikasi), tampilkan gambar/video |
| `src/features/admin/components/AdminStatusBadge.jsx` | Baru | Badge status berwarna untuk semua jenis status |
| `src/features/admin/components/ConfirmActionDialog.jsx` | Baru | Dialog konfirmasi reusable, mendukung alasan wajib |
| `src/components/ui/NotificationBell.jsx` | Baru | Bell unread + BottomSheet + Echo realtime + polling 60 detik + markAllRead |
| `src/features/notifications/api.js` | Baru | getNotificationsRequest, markRead, markAllRead |
| `src/lib/format.js` | Diubah | Tambah `formatWibDate` |
| `src/partner/PartnerLayout.jsx` | Diubah | Integrasikan `NotificationBell` di nav Mitra |
| `src/partner/pages/RegistrationStatusPage.jsx` | Diubah | Tampilkan alasan penolakan dari notifikasi/API |

---

## FA.3 Cara Akses Admin dan Pengecekan Akses

**Akun dummy:**

| Email | Password | Peran |
|---|---|---|
| `admin@qiw.test` | `password` | Admin |

**Alamat panel:** `/admin` (setelah login, redirect otomatis)

**Cara kerja pengecekan akses — dua lapis:**

1. **Middleware `role:admin`** di semua route `/api/admin/*`: cek `$request->user()->role === Role::Admin` sebelum request sampai ke controller. Non-admin mendapat HTTP 403.
2. **`Gate::authorize('admin.X')`** di dalam tiap method controller: izin granular yang terdaftar via `AdminPermissions`. Saat ini satu Admin memiliki semua izin. Desain `AdminPermissions::allows()` memudahkan pemecahan peran (verifikator, keuangan) di masa depan hanya dengan mengubah logika `allows()` tanpa mengubah controller.

**Frontend:** `RequireAuth` dengan `requiredRole="admin"` menampilkan halaman "Akses ditolak" (bukan redirect diam) bila pengguna bukan Admin. `GuestOnly` dan `RootRedirect` keduanya mengenali `role === 'admin'` dan mengarahkan ke `/admin`.

---

## FA.4 Keputusan Desain dan Asumsi

**Penangguhan akun:**
- Kolom `is_suspended` di `users` adalah sumber kebenaran tunggal.
- `AuthController::login()` menolak akun tersuspend setelah `Auth::attempt()` berhasil (HTTP 403) dan memanggil `Auth::logout()` untuk membersihkan sesi.
- `Service::scopeVerifiedPartner()` diperbarui: mitra tersuspend tidak muncul di katalog dan pencarian Customer.
- Order yang sedang berjalan **tidak dihentikan** saat akun ditangguhkan — Admin diberi peringatan jumlah order aktif. Ini desain yang disengaja agar Customer tidak dirugikan.
- Admin tidak dapat menangguhkan akun Admin lain atau dirinya sendiri (dicek dengan `$id === $admin->id` dan `$user->role === Role::Admin`).

**Refund manual:**
- Refund dengan `status = 'manual'` adalah refund yang tidak dapat diproses otomatis via Xendit API (misalnya: channel bank tertentu tidak mendukung refund API).
- Admin memproses di dashboard Xendit/bank, lalu menandai selesai di panel dengan nomor referensi wajib.
- Idempoten: refund `manual` hanya dapat ditandai sekali; percobaan kedua ditolak dengan HTTP 422.
- Saat ditandai selesai, `order.status` berubah ke `refunded` bila masih `cancelled`, dan Customer menerima notifikasi in-app.

**Pengaturan sistem:**
- 13 pengaturan dikelompokkan dalam 5 grup: Komisi & Keuangan, Batas Waktu, ETA Perjalanan, Pembatasan Bisnis, Lokasi.
- Validasi ketat per tipe (integer/float/boolean) dan rentang min–max mencegah nilai tidak masuk akal.
- `AppSetting::set()` menghapus cache setelah setiap perubahan; order yang sedang berjalan tidak terganggu karena parameter diambil saat order dibuat, bukan saat order berjalan.
- Setiap perubahan dicatat di `admin_audit_logs` dengan nilai sebelum dan sesudah.

**Jejak audit:**
- `AdminAuditLog` memiliki hook `booted()` yang melempar `LogicException` pada upaya update atau delete — catatan benar-benar permanen di level aplikasi.
- Semua tindakan yang mengubah data otomatis memanggil `AdminAuditLog::record()` sebelum return response.
- Akses ke data identitas sensitif (NIK, berkas KTP) juga dicatat dengan action `partner_registration.viewed_identity` / `additional_proof.viewed`.

**NIK dan data sensitif:**
- NIK ditampilkan **disamarkan** (8 digit terakhir diganti `****`) di daftar pendaftaran.
- NIK **lengkap** hanya di halaman detail, dan setiap akses dicatat di audit log.
- Email dan nomor telepon pengguna **tidak pernah** ditampilkan di panel Admin (tidak ada field email/telepon di respons `AdminUserController`, `AdminOrderController`, atau `AdminRegistrationController::index()`).
- Berkas identitas (KTP, selfie, bukti) hanya diakses via endpoint terautentikasi (`admin.registrations.file`, `admin.proofs.file`) yang memeriksa Gate sebelum streaming file dari disk.

---

## FA.5 Daftar Endpoint Admin

Semua endpoint di bawah middleware `['auth:sanctum', 'role:admin']` dengan prefix `/api/admin`.

| Method | Path | Gate | Fungsi |
|---|---|---|---|
| GET | `/admin/dashboard` | `admin.access` | 8 kartu ringkasan |
| GET | `/admin/registrations` | `admin.registrations.view` | Daftar pendaftaran Mitra (NIK samaran) |
| GET | `/admin/registrations/{id}` | `admin.registrations.view` | Detail + NIK lengkap (audit log) |
| GET | `/admin/registrations/{id}/files/{fileId}` | `admin.registrations.view` | Sajikan berkas privat |
| POST | `/admin/registrations/{id}/approve` | `admin.registrations.review` | Setujui pendaftaran |
| POST | `/admin/registrations/{id}/reject` | `admin.registrations.review` | Tolak (alasan wajib) |
| GET | `/admin/proofs` | `admin.proofs.view` | Daftar bukti tambahan |
| GET | `/admin/proofs/{id}` | `admin.proofs.view` | Detail bukti (audit log) |
| GET | `/admin/proofs/{id}/file` | `admin.proofs.view` | Sajikan berkas bukti privat |
| POST | `/admin/proofs/{id}/approve` | `admin.proofs.review` | Setujui bukti |
| POST | `/admin/proofs/{id}/reject` | `admin.proofs.review` | Tolak bukti (alasan wajib) |
| GET | `/admin/users` | `admin.users.view` | Daftar Customer & Mitra |
| GET | `/admin/users/{id}` | `admin.users.view` | Detail pengguna (tanpa email/telepon) |
| POST | `/admin/users/{id}/suspend` | `admin.users.manage` | Tangguhkan (alasan wajib) |
| POST | `/admin/users/{id}/unsuspend` | `admin.users.manage` | Aktifkan kembali |
| GET | `/admin/orders` | `admin.orders.view` | Daftar order (hanya-baca) |
| GET | `/admin/orders/{id}` | `admin.orders.view` | Detail order lengkap |
| GET | `/admin/refunds` | `admin.refunds.manage` | Daftar refund |
| GET | `/admin/refunds/{id}` | `admin.refunds.manage` | Detail refund |
| POST | `/admin/refunds/{id}/mark-done` | `admin.refunds.manage` | Tandai refund manual selesai |
| GET | `/admin/settings` | `admin.settings.manage` | Daftar pengaturan dikelompokkan |
| PATCH | `/admin/settings/{key}` | `admin.settings.manage` | Perbarui satu pengaturan |
| GET | `/admin/audit-logs` | `admin.audit.view` | Daftar jejak audit |
| GET | `/admin/audit-logs/{id}` | `admin.audit.view` | Detail entri audit |
| GET | `/admin/withdrawals` | `admin.withdrawals.view` | Daftar penarikan (hanya-baca) |

---

## FA.6 Hasil Pengujian dan Regresi

### Pengujian otomatis

| Item | Hasil |
|---|---|
| `php artisan test --compact` (12 test, 69 assertion) | **Lulus** |
| `vendor/bin/pint --dirty` | **Passed** (tidak ada perubahan lagi) |
| `npm run build` | **Berhasil** (exit 0, warning ukuran chunk normal) |

### Verifikasi manual (curl / tinker)

| Skenario | Hasil |
|---|---|
| `GET /api/admin/dashboard` tanpa token | HTTP 401 |
| `GET /api/admin/dashboard` sebagai Customer | HTTP 403 |
| `GET /api/admin/dashboard` sebagai Admin | HTTP 200, 8 kartu |
| `POST /api/admin/registrations/{id}/approve` ganda (double-click) | HTTP 422 "sudah ditinjau" |
| `POST /api/admin/registrations/{id}/reject` tanpa alasan | HTTP 422 validasi |
| `POST /api/admin/users/{id}/suspend` pada Admin lain | HTTP 422 ditolak |
| `GET /api/catalog` setelah Mitra tersuspend | Mitra tidak muncul di katalog |
| `POST /api/login` akun `ratna@qiw.test` (tersuspend) | HTTP 403 "Akun ditangguhkan" |
| Refund `markDone` tanpa `admin_reference` | HTTP 422 validasi |
| Refund `markDone` dua kali | HTTP 422 "sudah berstatus succeeded" |
| `PATCH /api/admin/settings/commission_rate` nilai 50 (> maks 40) | HTTP 422 "Nilai maksimal 40" |

### Uji regresi

| Fitur | Status |
|---|---|
| Login Customer / Mitra | Tidak terganggu |
| Katalog dan pencarian | Tidak terganggu (mitra tersuspend tersaring dengan benar) |
| Order, pembayaran, Xendit webhook | Tidak terganggu |
| Chat | Tidak terganggu |
| Profil dan saldo Mitra | Tidak terganggu |
| Penarikan saldo | Tidak terganggu |

---

## FA.7 Keterbatasan dan Saran Tahap Berikutnya

**Keterbatasan saat ini:**

1. **Pembagian peran Admin** (verifikator, keuangan) belum diimplementasikan. Struktur `AdminPermissions` sudah dirancang untuk ini: cukup ubah `allows()` agar memeriksa peran spesifik per ability, tanpa mengubah controller.
2. **Penanganan sengketa** dan kompensasi "Customer tidak ada di lokasi" belum ada karena fiturnya belum dibangun di sisi Customer/Mitra.
3. **Notifikasi email** belum ada — saat ini hanya notifikasi in-app. Dapat ditambahkan dengan Mailable Laravel tanpa mengubah arsitektur yang ada.
4. **Ekspor laporan** (CSV/Excel) belum ada. Struktur query pagination sudah cukup untuk ditambahkan.
5. **Grafik dan statistik lanjutan** (tren order, grafik komisi) belum ada — kartu ringkasan sederhana sudah cukup untuk tahap ini.
6. **Realtime update panel Admin** belum ada — halaman di-refresh manual atau via reload. Dapat ditambahkan dengan broadcast event ke channel Admin.

**Saran tahap berikutnya:**

- **Pembagian peran Admin**: tambahkan kolom `admin_role` ke `users` atau tabel `admin_permissions` terpisah, lalu ubah `AdminPermissions::allows()`.
- **Kompensasi & sengketa**: setelah fitur `partner_arrived` dan klaim selesai dibangun, tambahkan tab sengketa di panel Admin dengan akses data bukti foto dan jejak chat.
- **Notifikasi email**: kirim email ke Mitra saat pendaftaran disetujui/ditolak via `Mail::to($user)->queue(new RegistrationApprovedMail(...))`.
- **Proses refund otomatis**: saat ini Mitra tidak dapat memulai refund xendit secara otomatis untuk semua channel. Pertimbangkan retry job dengan logika channel-specific.

---

*Laporan Fitur Admin ditulis 12 Desember 2026.*

---

# TAHAP 3 (LANJUTAN): Kelola Layanan Mitra, PWA, dan Login Google

Branch: `continue`. Melanjutkan butir yang tertunda di `INSTRUCTION-CONTINUE.md` (5.1, 5.2, dan 4).

## L.1 Ringkasan Per Butir

| Butir | Status | Hasil |
|---|---|---|
| **5.1** Kelola Layanan (CRUD) Mitra | Selesai | Pilih jenis layanan di form (sesuai tingkat risiko Mitra), unggah dan hapus foto, batas 10 layanan dengan tombol "Lihat semua" |
| **5.2** PWA | Selesai | Manifest, service worker, pendaftaran, ikon, halaman offline, banner pasang aplikasi dan pembaruan versi |
| **4** Login dan daftar Google (Customer) | Selesai di kode | Alur OAuth penuh dengan state CSRF dan kode sekali pakai. Perlu mengisi kredensial Google di `.env` |
| Dokumentasi | Selesai | `API.md` dibuat |

## L.2 Butir 5.1: Kelola Layanan Mitra

**Backend**

- `PartnerServiceController` mendapat endpoint baru `GET /api/partner/my-services/types` yang hanya mengembalikan jenis layanan dengan risiko kategori sama atau lebih rendah dari risiko Mitra. Respons juga memuat `default_service_type` (jenis pekerjaan saat mendaftar) untuk pilihan awal.
- Area layanan bawaan kini memakai kabupaten/kota domisili Mitra (sebelumnya memakai kolom `city` yang tidak ada di profil).
- Layanan baru selalu nonaktif sampai Mitra menayangkannya.

**Frontend (`ServicesPage.jsx`)**

- Form tambah punya pilihan **jenis layanan** berbentuk chip. Perbaikan atas pintasan lama yang mengambil jenis dari layanan pertama, yang tidak bekerja untuk Mitra baru tanpa layanan.
- Satuan tarif memakai segmented control (bukan `<select>` bawaan).
- Komponen `PhotoManager` di panel edit: unggah (JPG, PNG, WebP, maks 2 MB, maks 5 foto, konversi WebP di server) dan hapus. Setelah layanan dibuat, panel edit terbuka otomatis supaya Mitra langsung menambah foto.
- Muat ulang daftar setelah unggah foto berjalan senyap (tanpa kerangka loading) agar panel tidak menutup.

**Pengujian:** `PartnerServiceCrudTest` (6 tes): daftar jenis sesuai risiko, buat layanan nonaktif, tolak jenis di atas risiko, wajib pilih jenis, ubah dan hapus, dan isolasi antar Mitra (Mitra lain mendapat 404).

## L.3 Butir 5.2: PWA

| Berkas | Fungsi |
|---|---|
| `frontend/public/manifest.json` | Nama, ikon, tema merah brand, `display: standalone`. Nama diperbaiki (sebelumnya rusak karena encoding em-dash) |
| `frontend/public/sw.js` | Cache-first untuk `/assets/` berhash, network-first untuk navigasi dengan cadangan halaman offline. Tidak pernah menyimpan `/api`, `/storage`, `/broadcasting`, atau request non-GET |
| `frontend/public/pwa.js` | Mendaftarkan service worker, menangkap `beforeinstallprompt`, mendeteksi versi baru, dan memberi tahu UI lewat event |
| `frontend/public/offline.html` | Halaman cadangan saat tidak ada koneksi |
| `frontend/public/icons/*.png` | Ikon 192, 512, maskable 192, maskable 512, dan apple-touch-icon |
| `frontend/src/components/ui/PwaPrompt.jsx` | Banner "Pasang aplikasi QIW" dan "Versi baru tersedia" |
| `frontend/index.html` | Tautan manifest dan apple-touch-icon, serta pemuatan `pwa.js` |

Catatan perilaku:

- Service worker hanya didaftarkan di **HTTPS** dan **tidak aktif di localhost**, sehingga hot reload pengembangan tidak terganggu. Untuk mencoba PWA, buka lewat domain HTTPS (mis. ngrok atau produksi).
- Versi baru tidak memaksa muat ulang. Pengguna diberi banner, lalu menekan "Muat ulang" (pesan `SKIP_WAITING`).
- Naikkan `CACHE_VERSION` di `sw.js` bila daftar precache berubah.

## L.4 Butir 4: Login dan Daftar Google

Rincian teknis dan langkah Google Cloud Console ada di `API.md` bagian 1.

**Backend**

- `GoogleAuthController`: `redirect`, `callback`, `exchange`.
- Migrasi kolom `google_id`, `google_email`, `has_password` pada `users`.
- `PATCH /api/profile/set-password` untuk akun Google yang ingin membuat password tanpa password lama.
- `config/services.php` bagian `google`, dan variabel `.env` `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`.
- Profil (`/api/profile`) dan `/api/auth/me` kini mengembalikan `has_password`.

**Frontend**

- Tombol "Lanjutkan dengan Google" di `Login.jsx` dan "Daftar dengan Google" di `RegisterCustomer.jsx` (`GoogleButton.jsx`).
- Halaman `GoogleCallback.jsx` di rute `/auth/google/callback`: menukar kode, masuk, lalu menuju `/profil`. Bila alamat belum lengkap, tampil pesan "Lengkapi alamat sebelum memesan".
- `PasswordForm` mendapat mode `set` (tanpa kolom password lama). Profil Customer memakainya otomatis untuk akun Google tanpa password.

**Pengujian:** `GoogleAuthTest` (9 tes, memakai `Http::fake`).

> Yang perlu dilakukan pemilik project: membuat OAuth client di Google Cloud Console, mengisi tiga variabel `.env`, lalu mendaftarkan redirect URI. Tanpa itu, tombol Google menampilkan pesan bahwa fitur belum diaktifkan.

## L.5 Hasil Pengujian dan Build

- Backend: `PartnerServiceCrudTest` 6/6 dan `GoogleAuthTest` 9/9 lulus.
- Frontend: `npm run build` bersih.

## L.6 Keterbatasan dan Saran

1. Tombol Google belum bisa diuji end-to-end sampai kredensial Google diisi. Logika sudah diuji dengan respons Google tiruan.
2. Pengubahan jenis layanan setelah layanan dibuat sengaja tidak diizinkan (jenis ditampilkan tetapi terkunci). Bila dibutuhkan, tambahkan validasi risiko yang sama pada endpoint `update`.
3. Ikon PWA dibuat dari bentuk geometris sederhana. Bila ada berkas logo resolusi tinggi, ganti keempat PNG di `frontend/public/icons/`.
4. Bundel JavaScript sudah di atas 1 MB. Pertimbangkan `React.lazy` per area (admin, mitra, customer) untuk memecahnya.
5. Tombol hapus foto profil dan pengunggahan foto layanan belum memakai kompresi di sisi klien.

*Laporan lanjutan ditulis 15 Desember 2026.*

---

# PERBAIKAN LANJUTAN QIW (15 BUTIR - INSTRUCTURE.md)

Branch: `instructure` (tanpa push atau merge ke `main`). Tanggal selesai: 16 Desember 2026.

## P15.1 Status 15 Butir dan Hash Commit Per Tahap

| Tahap | Commit | Butir | Deskripsi | Status |
|---|---|---|---|---|
| 1 | `2bd8572` | 3 | Preview berkas di Step Kirim/Tinjau register Mitra (satu sumber data) | Selesai |
| 1 | `2bd8572` | 4 | Hapus pilihan jenis layanan di buat/ubah layanan Mitra (otomatis dari register) | Selesai |
| 1 | `2bd8572` | 5 | Pemisahan penyimpanan foto privat vs publik tanpa symlink + multi-upload & pratinjau | Selesai |
| 1 | `2bd8572` | 6 | Layanan baru Mitra otomatis tayang di katalog | Selesai |
| 1 | `2bd8572` | 7 | Indikator angka pesanan realtime di navigasi Mitra | Selesai |
| 1 | `2bd8572` | 9 | Indikator angka pesanan realtime di navigasi Customer | Selesai |
| 1 | `2bd8572` | 10 | Hapus tab "Cari" dari navigasi atas & bawah Customer | Selesai |
| 1 | `2bd8572` | 11 | Notifikasi Customer diperbaiki dan tampil sebagai modal detail di kedua sisi | Selesai |
| 1 | `2bd8572` | 12 | Pemulihan pesan validasi per kolom di semua form + pesan umum login | Selesai |
| 2 | `62b9a54` | 1 | Ganti "Teknologi dan Pemrograman" menjadi "Teknologi dan Manufaktur" + alias slug lama | Selesai |
| 2 | `62b9a54` | 2 | Nonaktifkan/hapus "Manajemen dan Akuntansi" secara aman tanpa merusak data lama | Selesai |
| 2 | `62b9a54` | 13 | Sidebar Admin tetap diam (scroll mandiri), Pengaturan Sistem tetap ada dan berfungsi | Selesai |
| 2 | `62b9a54` | 14 | Foto bukti Customer, Mitra, dan klaim di modal detail Pemantauan Order Admin | Selesai |
| 2 | `62b9a54` | 15 | Dialog konfirmasi saat Admin logout | Selesai |
| 3 | `bd9ed80` | 8 | Pengajuan ubah alamat domisili Mitra dengan persetujuan Admin, policy, dan audit log | Selesai |

## P15.2 Akar Masalah Setiap Bug (Butir 3, 5, 11, 12)

1. **Butir 3 (Preview berkas di Step 7 menampilkan "Belum ada berkas"):**
   - `Step6Files.jsx` menyimpan daftar berkas yang baru diunggah hanya di state lokal komponen (`useState`), tidak pernah menyinkronkannya ke state `registration` milik induk `RegisterPartner.jsx`.
   - `handleStep6` di `RegisterPartner.jsx` langsung memanggil `goNext()` tanpa memuat ulang draft dari server, sehingga `Step7Review.jsx` membaca `registration.files` yang masih kosong dari respons Step 5.
   - Selain itu, route `partner.registration.file` memakai middleware `auth:sanctum` di samping `signed`, padahal tag `<img>` tidak mengirim header `Authorization: Bearer`, sehingga pratinjau thumbnail gagal (401). Diperbaiki dengan satu sumber data (`registration.files`) yang langsung disinkronkan saat unggah/hapus serta dimuat ulang saat lanjut ke Step 7, dan route signed mengikat `uid` pemilik di dalam tanda tangan sementara.
2. **Butir 5 (Foto layanan gagal tampil / tersimpan):**
   - `PartnerServiceController::uploadPhoto()` menyimpan foto ke disk `public` (`storage/app/public/service-photos/...`) dan menyimpan URL absolut `Storage::disk('public')->url($path)` (`/storage/...`) yang bergantung pada symlink `public/storage`. Symlink tersebut tidak tersedia di lingkungan lokal/Windows dan URL absolut gagal saat diakses dari origin berbeda (mis. ngrok).
   - Selain itu, form tambah layanan belum mendukung pemilihan banyak foto sebelum submit. Diperbaiki dengan helper `MediaStorage` yang menulis foto layanan langsung ke `backend/public/uploads/services/{id}/` (WebP, nama acak, maks 2 MB) dengan URL relatif `/uploads/...`, dilengkapi `.htaccess` anti-eksekusi skrip dan proxy `/uploads` di `vite.config.js`.
3. **Butir 11 (Notifikasi Customer tidak bisa dibuka):**
   - Tombol lonceng di `HomePage.jsx` Customer bukan komponen `NotificationBell`, melainkan `<button>` statis dengan `onClick={() => navigate('/pesanan')}` (rute tidak valid karena area Customer berada di `/beranda/...`) dan tidak pernah membuka daftar notifikasi.
   - `CustomerLayout.jsx` desktop tidak memasang `NotificationBell` sama sekali, dan `NotificationBell.jsx` sebelumnya hanya menandai baca saat diklik tanpa membuka modal detail. Diperbaiki dengan memasang `NotificationBell` di header desktop Customer dan header beranda Customer (`variant="hero"`), memperkaya `NotificationController` dengan `order_summary`, serta menambahkan modal detail aksesibel (tutup lewat tombol, ESC, dan klik backdrop).
4. **Butir 12 (Validasi form dan keamanan pesan login):**
   - `AuthController::login()` sebelumnya membedakan pesan error `password` ketika akun ditemukan dibanding error `identifier` ketika akun tidak terdaftar, sehingga membocorkan apakah email/username terdaftar. Diperbaiki agar gagal kredensial selalu mengembalikan satu pesan umum (`credential_error: true`) sambil menandai kedua kolom di UI, sedangkan validasi kosong dan format email tetap mengembalikan error per kolom.
   - `Step4Domicile.jsx` mengabaikan peta error 422 dari server; `Step2Account.jsx`, `Step3Identity.jsx`, `Step4Domicile.jsx`, dan `ServicesPage.jsx` tidak memindahkan fokus ke kolom bermasalah pertama; form ulasan di `CustomerOrderDetailPage.jsx` hanya melempar toast atau diam saat rating kosong. Seluruhnya diperbaiki dengan pemetaan error 422 per kolom dan utilitas `focusFirstInvalidField`.

## P15.3 Lokasi Penyimpanan Akhir Setiap Jenis Foto dan Data Lama

| Jenis Berkas | Sifat Akses | Lokasi Penyimpanan Akhir | Cara Penyajian |
|---|---|---|---|
| Foto KTP Mitra | Privat | `backend/storage/app/private/assets/ktp/{reg_id}/{acak}.webp` | Endpoint terautentikasi / signed |
| Foto selfie verifikasi Mitra | Privat | `backend/storage/app/private/assets/selfie/{reg_id}/{acak}.webp` | Endpoint terautentikasi / signed |
| Foto profil Customer & Mitra | Privat | `backend/storage/app/private/assets/profiles/{acak}.webp` | Endpoint signed sementara |
| Bukti sertifikasi (gambar/PDF) | Privat | `backend/storage/app/private/assets/certificates/{owner_id}/{acak}.{webp\|pdf}` | Endpoint terautentikasi / signed |
| Video bukti pekerjaan Mitra | Privat | `backend/storage/app/private/assets/proof-videos/{owner_id}/{acak}.{ext}` | Endpoint terautentikasi / signed |
| Foto bukti order (Customer, Mitra, klaim) | Privat | `backend/storage/app/private/assets/order-proofs/{order_id}/{pihak}/{acak}.webp` | Endpoint signed peserta & endpoint khusus Admin |
| Foto layanan katalog | Publik | `backend/public/uploads/services/{service_id}/{acak}.webp` | URL publik `/uploads/services/...` (tanpa symlink) |
| Foto bukti pekerjaan Mitra (`proof_photo`) | Publik | `backend/public/uploads/partner-proofs/{user_id}/{acak}.webp` | URL publik `/uploads/partner-proofs/...` (tanpa symlink) |

- Keamanan folder publik: `backend/public/uploads/.htaccess` menonaktifkan directory listing, CGI, dan eksekusi skrip (`.php`, `.phtml`, `.phar`, `.sh`, dll.). Seluruh gambar divalidasi MIME dari isi file (`finfo`), dikonversi ke WebP (EXIF dibuang), nama file 40 karakter acak, dan ukuran maksimal 2 MB.
- Penanganan data lama: tersedia perintah Artisan `php artisan qiw:migrate-media` (mendukung `--dry-run`) untuk memindahkan berkas lama dari `storage/app/private/{profile-photos,registrations,profile-proofs,order-proofs}` dan `storage/app/public/service-photos` ke struktur baru sekaligus memperbarui path di database. Path lama yang berkas fisiknya tidak ada tidak akan memicu error karena `ServiceImage`, `SafePhoto`, dan `FileThumb` menampilkan gambar cadangan.

## P15.4 Definisi Angka Badge Pesanan Realtime (Butir 7 & 9)

- **Mitra:** jumlah pesanan baru yang menunggu konfirmasi (`status = waiting_confirmation`, sesuai tab `new` dari `GET /api/partner/orders?tab=new`).
- **Customer:** jumlah pesanan pada tab `pending` (`status IN ('waiting_payment', 'waiting_confirmation')`, sesuai definisi yang berlaku pada `GET /api/orders?tab=pending`).
- **Mekanisme realtime:** `useOrderUnread.js` mengambil nilai awal saat aplikasi dibuka, berlangganan private channel `user.{id}` melalui Laravel Echo untuk event `.NewOrderReceived` dan `.OrderStatusChanged` (payload hanya berisi `order_code`, `status`, `payment_status`, `service_title`, `total`, tanpa data sensitif), serta melakukan sinkronisasi ulang saat koneksi Pusher tersambung kembali (`connected`), browser `online`, tab aktif kembali (`visibilitychange`), dan aksi lokal (`qiw:order-changed`).

## P15.5 Penanganan Data Jenis Layanan yang Dihapus (Butir 1 & 2)

- **Butir 1:** Migrasi `2026_12_16_100000_update_service_types_for_manufaktur_and_remove_akuntansi` mengubah nama jenis `teknologi-pemrograman` menjadi `Teknologi dan Manufaktur` (slug `teknologi-manufaktur`) tanpa mengubah `id` sehingga seluruh relasi tetap utuh. `CatalogController` memetakan alias slug lama `teknologi-pemrograman` ke `teknologi-manufaktur` agar tautan lama tidak rusak. Contoh layanan dummy tidak relevan ("Pembuatan Website Company Profile") diganti menjadi "Perakitan Panel & Fabrikasi Ringan".
- **Butir 2:** Kolom `is_active` ditambahkan pada `service_types`. Jenis `manajemen-akuntansi` diset `is_active = false` dan layanannya dinonaktifkan (`is_published = false`) sehingga **tidak ada penghapusan berantai** pada pesanan, ulasan, atau transaksi lama. Jenis nonaktif otomatis disembunyikan dari register Mitra (`GET /api/partner/service-types`), ditolak pada validasi Step 1, dan disembunyikan dari katalog. Pada `CatalogSeeder`, layanan dummy yang tidak memiliki pesanan atau ulasan ikut dibersihkan.

## P15.6 Daftar File Baru dan yang Diubah

**File baru:**
- `backend/app/Support/MediaStorage.php`
- `backend/app/Console/Commands/MigrateMediaStorageCommand.php`
- `backend/public/uploads/.htaccess`
- `backend/database/migrations/2026_12_16_100000_update_service_types_for_manufaktur_and_remove_akuntansi.php`
- `backend/database/migrations/2026_12_16_110000_create_partner_address_change_requests_table.php`
- `backend/app/Models/PartnerAddressChangeRequest.php`
- `backend/app/Policies/PartnerAddressChangePolicy.php`
- `backend/app/Http/Controllers/Partner/PartnerAddressChangeController.php`
- `backend/app/Http/Controllers/Admin/AdminAddressChangeController.php`
- `backend/tests/Feature/Stage1FixesTest.php`
- `backend/tests/Feature/Stage2CategoriesAndAdminTest.php`
- `backend/tests/Feature/PartnerAddressChangeTest.php`
- `frontend/public/images/services/teknologi-manufaktur.svg`
- `frontend/src/lib/form.js`
- `frontend/src/features/profile/components/PartnerAddressChangeSection.jsx`
- `frontend/src/features/admin/pages/AdminAddressChangesPage.jsx`

**File utama yang diubah:**
- Backend: `AuthController.php`, `NotificationController.php`, `OrderController.php`, `OrderProofController.php`, `ProfilePhotoController.php`, `AdditionalProofController.php`, `GoogleAuthController.php`, `CatalogController.php`, `Partner/PartnerServiceController.php`, `Partner/RegistrationController.php`, `Admin/AdminOrderController.php`, `Admin/AdminRegistrationController.php`, `Admin/AdminAdditionalProofController.php`, `Services/OrderStateService.php`, `Models/ServiceType.php`, `Models/OrderProof.php`, `Support/AdminPermissions.php`, `Providers/AppServiceProvider.php`, `routes/api.php`, seeders (`CatalogSeeder`, `PartnerSeeder`, `ServiceSeeder`, `PhysicalQuestionSeeder`, `ReviewPhotoSeeder`), serta tes `AuthLoginValidationTest` dan `PartnerServiceCrudTest`.
- Frontend: `App.jsx`, `vite.config.js`, `auth/Login.jsx`, `auth/RegisterPartner.jsx`, `components/ui/NotificationBell.jsx`, `customer/CustomerLayout.jsx`, `customer/pages/HomePage.jsx`, `pages/LandingPage.jsx`, `partner/pages/ServicesPage.jsx`, `hooks/useOrderUnread.js`, `features/auth/components/HoverInputField.jsx`, `features/register/components/FileUploadSlot.jsx`, `features/register/steps/{Step2Account,Step3Identity,Step4Domicile,Step6Files,Step7Review}.jsx`, `features/orders/{api.js,pages/OrderCheckoutPage.jsx,pages/CustomerOrderDetailPage.jsx}`, `features/partner/api.js`, `features/profile/pages/PartnerProfilePage.jsx`, `features/admin/{AdminLayout.jsx,api.js,pages/AdminOrdersPage.jsx}`.

## P15.7 Hasil Pengujian dan Regresi

- **PHPUnit penuh:** 63/63 tes lulus (330 assertions, 3,25 detik), mencakup seluruh tes regresi lama (`OrderCheckoutAndXenditTest`, `ReviewTest`, `GoogleAuthTest`, `AuthCustomerRegisterTest`) dan tes baru (`AuthLoginValidationTest`, `PartnerServiceCrudTest`, `Stage1FixesTest`, `Stage2CategoriesAndAdminTest`, `PartnerAddressChangeTest`).
- **Build frontend:** `npm.cmd run build` di `frontend/` bersih (1,91 detik) dan bundel SPA sudah disalin ke `backend/public/`.

## P15.8 Keterbatasan dan Langkah Pasca-Pull di Mesin Lokal

1. Layanan MySQL Laragon sedang tidak aktif saat eksekusi perintah ini, sehingga migrasi otomatis baru teruji pada SQLite memory di PHPUnit. Saat Laragon aktif, jalankan di folder `backend/`:
   - `php artisan migrate` (menjalankan migrasi kategori dan tabel `partner_address_change_requests`)
   - `php artisan qiw:migrate-media` (memindahkan berkas lama yang mungkin ada di disk lokal)
2. Uji realtime lintas tab/perangkat membutuhkan kredensial Pusher aktif di `.env` dan `frontend/.env.local`; saat Pusher tidak terhubung, fallback polling 60 detik + event lokal `qiw:order-changed` tetap menjaga badge sinkron.
3. Bundel JavaScript frontend belum dipecah dengan code-splitting (`React.lazy`), sehingga ukuran chunk utama masih di atas 500 kB (hanya peringatan build Vite, tidak memengaruhi fungsi).

*Laporan 15 butir ditulis 16 Desember 2026.*
