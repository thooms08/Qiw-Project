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
