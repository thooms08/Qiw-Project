# REPORT-PENYEMPURNAAN.md
# Laporan Penyempurnaan Order, Kompensasi, dan Saldo Mitra QIW

Dokumen ini melaporkan hasil penyempurnaan berdasarkan `INSTRUCTURE.md`.
Dikerjakan dalam tiga tahap bertahap; setiap tahap di-commit terpisah setelah lolos uji.
Tidak ada push atau merge ke `main` selama proses ini.

---

## Status Keseluruhan Per Poin

| Poin | Deskripsi | Status | Tahap |
|---|---|---|---|
| 1 | Nonaktifkan pembatasan bisnis via saklar konfigurasi | **Selesai** | Tahap 1 |
| 2 | Alamat order diambil dari profil Customer | **Ditunda** | Tahap 2 |
| 3 | Kompensasi Customer tidak ada di lokasi (versi ringkas) | **Ditunda** | Tahap 3 |
| 4 | Perjelas alur setelah DP dibayar | **Selesai** | Tahap 1 |
| 5 | Hanya order tunai yang boleh diubah ke DP | **Selesai** | Tahap 1 |
| 6 | Halaman saldo Mitra rinci | **Ditunda** | Tahap 2 |
| 7 | Waktu perjalanan dummy dan perkiraan tiba | **Selesai** | Tahap 1 |

---

## Tahap 1 — Selesai

> Commit: `08f14d6` di branch `order`.
> Verifikasi: `pint` passed, 10/10 test backend passed, `npm run build` berhasil, seeder 12 order berjalan tanpa error.

### Poin 1 — Saklar Pembatasan Bisnis

**Masalah:** Customer tidak bisa memesan setelah beberapa kali batal karena `max_cancellations_per_day_per_customer` aktif tanpa saklar on/off. Menyulitkan testing selama development.

**Perbaikan:**
- Migrasi `2026_12_11_080401_add_business_restrictions_setting.php`: tambah `business_restrictions_enabled = 'false'` ke `app_settings`.
- `OrderController::store()`: cek `max_cancellations_per_day_per_customer` dan `max_active_orders_per_customer` dibungkus `if ($restrictionsEnabled)`.
- Rate limiting teknis (5 order/10 menit via `RateLimiter`) **tidak diubah** — itu pembatasan keamanan, bukan bisnis.
- Tidak ada perubahan frontend — semua pesan error sudah datang dari `err.response?.data?.message`.

**Cara mengaktifkan kembali di produksi:**
```bash
php artisan tinker --execute 'App\Models\AppSetting::set("business_restrictions_enabled", "true");'
```

**File yang diubah:**

| File | Perubahan |
|---|---|
| `backend/database/migrations/2026_12_11_080401_add_business_restrictions_setting.php` | Baru |
| `backend/app/Http/Controllers/OrderController.php` | Bungkus cek pembatasan bisnis |

---

### Poin 4 dan 5 — Matriks Aksi Pembayaran

**Masalah (akar):**
1. `CustomerOrderDetailPage` menampilkan "Lanjutkan Pembayaran DP" berdasarkan `status === 'waiting_payment'` saja, tanpa memeriksa `payment_status`. Setelah DP terbayar (order pindah ke `waiting_confirmation`), tombol ini masih bisa muncul di jendela polling sebelum state diperbarui.
2. `continuePayment()` dan `switchToDp()` di backend tidak menolak bila `payment_status = paid` — celah pembayaran ganda.
3. Order bermetode xendit yang sudah terbayar bisa diajukan ubah metode lewat API langsung.

**Perbaikan backend:**
- `continuePayment()`: guard awal — tolak HTTP 422 bila `payment_status = paid`.
- `switchToDp()`: pisah dua guard: (a) tolak dengan pesan khusus bila xendit+paid, (b) tolak biasa bila xendit belum bayar.
- `formatOrder()` dan `formatForPartner()`: tambah field `dp_paid: boolean` = `payment_method=xendit AND payment_status=paid` sebagai sinyal tunggal untuk frontend.

**Matriks aksi yang berlaku:**

| Kondisi | Aksi Customer |
|---|---|
| `xendit`, `waiting_payment`, invoice pending aktif | Tombol "Lanjutkan Pembayaran DP" |
| `xendit`, `dp_paid = true` | Lencana "DP sudah dibayar" + info sisa tunai. Tidak ada tombol bayar. |
| Baru kembali dari Xendit (`?payment=success`), webhook belum masuk | Banner "Memverifikasi pembayaran..." — sembunyikan tombol bayar |
| `cash`, status aktif sebelum final | Tombol "Ubah ke Bayar DP (40%)" |
| Order final | Tidak ada aksi pembayaran |

**Perbaikan frontend (`CustomerOrderDetailPage`):**
- State `verifyingPayment` aktif saat redirect kembali dari Xendit dengan `?payment=success`; dimatikan otomatis saat polling mengonfirmasi `payment_status=paid`.
- `hasActiveInvoice`: hanya tampil bila `xendit + waiting_payment + !dpPaid + !verifying + payment.status=pending + ada invoice_url`.
- `canSwitchToDp`: hanya untuk `payment_method=cash`, arah satu arah.
- Import duplikat `useNavigate` dihapus (bug yang ditemukan saat implementasi).

**Perbaikan frontend (`PartnerOrderDetailPage`):**
- `isCashInfo` menggunakan `dp_paid` untuk menampilkan jumlah tunai yang benar kepada Mitra.

**File yang diubah:**

| File | Perubahan |
|---|---|
| `backend/app/Http/Controllers/OrderController.php` | Guard di `continuePayment()` dan `switchToDp()`; tambah `dp_paid` ke `formatOrder()` |
| `backend/app/Http/Controllers/PartnerOrderController.php` | Tambah `dp_paid` ke `formatForPartner()` |
| `frontend/src/features/orders/pages/CustomerOrderDetailPage.jsx` | Tulis ulang panel aksi pembayaran |
| `frontend/src/features/orders/pages/PartnerOrderDetailPage.jsx` | Perbaiki teks `isCashInfo` |

---

### Poin 7 — ETA Waktu Perjalanan Dummy

**Rumus:**
```
straightKm      = Haversine(koordinat_customer, koordinat_mitra)
estimatedKm     = straightKm × eta_road_factor
travelMinutes   = ceil((estimatedKm / eta_avg_speed_kmh) × 60)
totalMinutes    = travelMinutes + eta_prep_minutes   ← hanya di checkout
etaArrivalAt    = waktu_terima + travelMinutes       ← disimpan saat accept
```

**Konstanta di `app_settings`:**

| Key | Nilai awal | Keterangan |
|---|---|---|
| `eta_road_factor` | 1.3 | Pengali jarak lurus ke estimasi jarak jalan |
| `eta_avg_speed_kmh` | 30 | Kecepatan asumsi Mitra (km/jam) |
| `eta_prep_minutes` | 10 | Waktu persiapan Mitra sebelum berangkat (hanya di checkout) |

**Implementasi:**
- Migrasi: tambah `eta_arrival_at` (timestamp nullable) dan `eta_minutes` (smallint nullable) ke tabel `orders`.
- `PartnerOrderController::accept()`: saat Mitra terima order, ambil koordinat dari `partner.profile`, hitung ETA, simpan ke `order.eta_arrival_at` dan `order.eta_minutes`.
- `OrderController::quote()`: terima `customer_lat` dan `customer_lng` opsional. Bila tersedia bersama koordinat profil Mitra, hitung ETA termasuk `prep_minutes` dan sertakan di response.
- `OrderCheckoutPage`: kirim koordinat ke request quote; tampilkan blok ETA bila `quote.eta` tersedia.
- `useCountdown` hook baru: hitung mundur ke target ISO, update tiap detik.
- `CustomerOrderDetailPage` dan `PartnerOrderDetailPage`: panel ETA saat `on_the_way` dengan hitung mundur + progress bar. Bila ETA terlewati: pesan ramah tanpa mengubah status order secara otomatis.

**File yang diubah/dibuat:**

| File | Perubahan |
|---|---|
| `backend/database/migrations/2026_12_11_081411_add_eta_arrival_at_to_orders_table.php` | Baru |
| `backend/app/Models/Order.php` | Tambah `eta_arrival_at`, `eta_minutes` ke fillable dan casts |
| `backend/app/Http/Controllers/OrderController.php` | `quote()` terima koordinat, hitung ETA |
| `backend/app/Http/Controllers/PartnerOrderController.php` | `accept()` simpan ETA |
| `frontend/src/hooks/useCountdown.js` | Baru |
| `frontend/src/features/orders/pages/OrderCheckoutPage.jsx` | Tampilkan ETA dari quote |
| `frontend/src/features/orders/pages/CustomerOrderDetailPage.jsx` | Panel ETA saat `on_the_way` |
| `frontend/src/features/orders/pages/PartnerOrderDetailPage.jsx` | Panel ETA saat `on_the_way` |

---

### Hasil Verifikasi Tahap 1

| Item | Hasil |
|---|---|
| `vendor/bin/pint --dirty` | Passed |
| `php artisan test --filter=Order` | 10/10 passed |
| `php artisan db:seed --class=OrderSeeder` | 12 order dummy, tanpa error |
| `npm run build` | Berhasil (warning ukuran chunk normal) |
| Bug ditemukan | Import `useState` duplikat di `PartnerOrderDetailPage` — diperbaiki |

---

## Tahap 2 — Ditunda

Akan dikerjakan setelah Tahap 1 dikonfirmasi stabil.

### Poin 6 — Halaman Saldo Mitra Rinci

Halaman saldo saat ini sudah menampilkan riwayat transaksi dengan infinite scroll. Yang akan ditambahkan:
- Pisah halaman **Dana Masuk** dan **Dana Keluar** (tab atau halaman terpisah).
- Tombol **"Lihat Detail"** per transaksi yang membuka halaman detail dengan rincian perhitungan (komisi, pembagian DP, penarikan).
- Filter periode (hari ini, 7 hari, bulan ini).
- Paginasi terpisah per halaman.
- Jenis entri ledger baru dari Poin 3 (kompensasi) tercermin dengan label yang jelas.

### Poin 2 — Alamat Order dari Profil Customer

**Hal yang perlu dicek terlebih dahulu sebelum implementasi:**
Kolom alamat Customer kemungkinan sudah ada di tabel `users` dari migrasi branch `profile` (`2026_12_06_013701_add_profile_fields_to_users_table.php`). Bila ada, migrasi tambahan tidak diperlukan — cukup membaca dari kolom yang ada.

Langkah yang akan dilakukan:
1. Cek kolom `users` di branch `order` (hasil merge dari `profile`).
2. Bila kolom alamat sudah ada: backend tinggal membaca dari `users` dan mengabaikan kolom alamat dari request checkout.
3. Bila belum ada: buat migrasi kecil tambah kolom alamat ke `users`.
4. Hapus bagian form alamat dari `OrderCheckoutPage`, tampilkan pratinjau alamat dari profil dengan tautan "Ubah alamat di Profil".
5. Backend salin alamat sebagai snapshot ke `orders` agar order lama tidak berubah bila profil diperbarui.

---

## Tahap 3 — Ditunda (hanya jika Tahap 1 dan 2 stabil)

### Poin 3 — Kompensasi Customer Tidak Ada di Lokasi (Versi Ringkas)

Versi yang akan dikerjakan mencakup:
- Status baru `partner_arrived` di mesin state.
- Tombol "Saya Sudah Tiba" untuk Mitra dengan cek radius (konfigurasi, awal 200 meter).
- Hitung mundur waktu tunggu (konfigurasi, awal 15 menit).
- Tombol "Customer tidak ada" aktif setelah waktu tunggu habis.
- Kompensasi: persentase DP (konfigurasi) dikreditkan ke saldo Mitra, sisa DP dikembalikan ke Customer.
- Order tunai: dibatalkan tanpa kompensasi, dicatat sebagai pelanggaran.

Fitur yang **dilewati** di versi ringkas ini:
- Foto bukti klaim.
- Jejak komunikasi chat sebagai syarat klaim.
- Mekanisme bantahan Customer.
- Penanganan sengketa dan panel admin.

---

## Catatan Teknis Lintas Tahap

**Saklar pembatasan bisnis** (`business_restrictions_enabled`): nilai `false` selama development, ubah ke `true` sebelum production.

**Nilai konfigurasi untuk pengujian cepat** (ubah via `app_settings` di database):

| Key | Nilai dev cepat | Nilai produksi |
|---|---|---|
| `business_restrictions_enabled` | `false` | `true` |
| `eta_prep_minutes` | `2` | `10` |
| `partner_response_timeout_minutes` | `2` | `15` |
| `payment_timeout_minutes` | `5` | `60` |

**Kebijakan branch:** semua perubahan di branch `order`, commit terpisah per tahap, tidak push atau merge ke `main` sampai diminta.

---

*Dokumen ini ditulis 11 Desember 2026. Diperbarui setiap akhir tahap.*

---

# Laporan Penyempurnaan Lanjutan — Poin 2, 3, dan 6

> Branch: `order`. Dikerjakan dalam 4 tahap terpisah setelah laporan di atas.
> Semua tahap di-commit terpisah setelah lolos uji. Tidak ada push atau merge ke `main`.
> `php artisan test --compact`: 12/12 lulus (69 assertion). `npm run build`: bersih (exit 0).

---

## Status Per Poin (Pembaruan)

| Poin | Deskripsi | Status Lama | Status Baru | Commit |
|---|---|---|---|---|
| 1 | Nonaktifkan pembatasan bisnis via saklar konfigurasi | Selesai | — | `08f14d6` |
| 2 | Alamat order diambil dari profil Customer | **Ditunda** | **Selesai** | `931973c` |
| 3 | Kompensasi Customer tidak ada di lokasi (versi ringkas) | **Ditunda** | **Selesai** | `aa8fce9` |
| 4 | Perjelas alur setelah DP dibayar | Selesai | — | `08f14d6` |
| 5 | Hanya order tunai yang boleh diubah ke DP | Selesai | — | `08f14d6` |
| 6 | Halaman saldo Mitra rinci | **Ditunda** | **Selesai** | `574c863` |
| 7 | Waktu perjalanan dummy dan perkiraan tiba | Selesai | — | `08f14d6` |
| — | Pembersihan: hapus batas order aktif permanen + seeder pesanan | Baru | **Selesai** | `8710588` |

---

## Tahap 0 — Pembersihan (`8710588`)

### 0a — Hapus permanen batas pesanan aktif

**Alasan:** Batas `max_active_orders_per_customer` sebelumnya hanya dibungkus saklar, sehingga bisa aktif kembali bila saklar dihidupkan. Sesuai instruksi, batas ini dihapus sepenuhnya agar Customer dapat memesan bebas. Saklar `business_restrictions_enabled` **tetap ada hanya untuk batas pembatalan harian**.

**File yang diubah:**

| File | Perubahan |
|---|---|
| `backend/app/Http/Controllers/OrderController.php` | Hapus blok cek `max_active_orders_per_customer` dari `store()` |
| `backend/database/migrations/2026_12_09_081118_create_app_settings_table.php` | Hapus baris `max_active_orders_per_customer` dari insert awal |
| `backend/database/migrations/2026_12_12_121041_remove_max_active_orders_setting.php` | **Baru** — migrasi hapus baris dari DB yang sudah berjalan |

### 0b — Bersihkan seeder pesanan

**Alasan:** Pengguna menguji order lewat alur aplikasi sungguhan, bukan dari seeder. Order dummy mengganggu pengujian realistis.

**Yang dihapus/diperbarui:**

| File | Perubahan |
|---|---|
| `backend/database/seeders/OrderSeeder.php` | **Dihapus** sepenuhnya |
| `backend/database/seeders/WithdrawalSeeder.php` | Hapus referensi kode order dummy (`QIW-SEED-07` dll), ganti tipe ledger `commission` → `dp_net_credit`, `order_id = null` untuk semua entri |
| `backend/database/seeders/DatabaseSeeder.php` | Hapus `OrderSeeder`, tambah `AdminSeeder` |
| `backend/database/seeders/AdminSeeder.php` | **Baru** — akun `admin@qiw.test / password` |
| `backend/app/Enums/Role.php` | Tambah `case Admin = 'admin'` |

---

## Tahap A — Halaman Saldo Mitra Rinci (`574c863`)

### Desain

Halaman saldo sebelumnya hanya menampilkan riwayat transaksi dengan infinite scroll satu halaman. Sekarang dipecah menjadi **3 tab: Ringkasan, Dana Masuk, Dana Keluar**, dengan filter periode, pencarian kode order, pagination, dan drawer detail per transaksi.

### Backend

| File | Perubahan |
|---|---|
| `backend/app/Http/Controllers/PartnerLedgerController.php` | Ditulis ulang: 5 method (`summary`, `transactions`, `transactionsIn`, `transactionsOut`, `show`) |
| `backend/routes/api.php` | Tambah 3 route baru: `GET /partner/ledger/in`, `/partner/ledger/out`, `/partner/ledger/transactions/{id}` |

**Endpoint baru:**

| Method | Path | Fungsi |
|---|---|---|
| GET | `/partner/ledger/summary` | Ringkasan saldo + total_in/out per periode |
| GET | `/partner/ledger/transactions` | Semua entri (campuran masuk+keluar) |
| GET | `/partner/ledger/in` | Hanya Dana Masuk (amount > 0) |
| GET | `/partner/ledger/out` | Hanya Dana Keluar (amount < 0) |
| GET | `/partner/ledger/transactions/{id}` | Detail satu entri: saldo sebelum/sesudah, rincian order/penarikan |

**Filter yang didukung:** `period` (today/7days/30days/month/custom), `date_from`, `date_to`, `q` (kode order), `per_page`.

**Tipe entri ledger yang didukung:** `dp_net_credit`, `cash_commission`, `commission`, `withdrawal_hold`, `withdrawal_reversal`, `cash_commission_owed`, `partner_compensation` (dari Tahap C).

### Frontend

| File | Perubahan |
|---|---|
| `frontend/src/features/orders/pages/PartnerSaldoPage.jsx` | Ditulis ulang dengan 3 tab, FilterBar, EntryDetailDrawer |
| `frontend/src/features/orders/api.js` | Tambah `getLedgerInRequest`, `getLedgerOutRequest`, `getLedgerEntryRequest` |
| `frontend/src/lib/format.js` | Tambah `formatWibDateTime`, `formatWibDate` |

**Fitur halaman baru:**
- Tab **Ringkasan**: statistik masuk/keluar per periode + filter cepat + tautan ke Dana Masuk/Keluar
- Tab **Dana Masuk / Dana Keluar**: infinite scroll, filter periode, pencarian kode order
- **Drawer detail**: jumlah besar berwarna, saldo sebelum/sesudah, rincian order (komisi, DP, partner_net), rincian penarikan (channel, status, referensi)
- Modal Tarik Saldo dan Tambah Rekening tetap dipertahankan dari versi sebelumnya

---

## Tahap B — Alamat Order dari Profil Customer (`931973c`)

### Keputusan Desain

**1 akun = 1 alamat** (sesuai instruksi). Customer mengisi alamat profil sekali, lalu disalin sebagai **snapshot** ke setiap order baru. Order lama tidak berubah bila profil diperbarui.

**Pilihan ETA:** ETA di checkout kini menggunakan koordinat profil Customer dari DB, bukan dari geolokasi frontend yang dikirim setiap request. Ini lebih aman (tidak mudah dipalsukan) dan konsisten.

**Pemblokiran checkout:** Bila profil belum lengkap, `store()` mengembalikan HTTP 422 dengan `error_code: location_incomplete`. Frontend mendeteksi kode ini dan menampilkan tautan ke halaman Profil.

**Perubahan alamat saat order aktif:** Instruksi menyarankan mencegah perubahan alamat saat ada order aktif. **Keputusan**: tidak diimplementasikan karena perubahan profil sudah tidak mempengaruhi order yang ada (snapshot). Peringatan ini tidak diperlukan — order lama tetap memakai snapshot lokasi saat dipesan.

### Migrasi

| File | Perubahan |
|---|---|
| `2026_12_12_133826_add_location_to_users_table.php` | **Baru** — 12 kolom lokasi ke `users`: `location_province_code/name`, `location_regency_code/name`, `location_district_code/name`, `location_village_code/name`, `location_address_detail`, `location_landmark`, `location_latitude`, `location_longitude` |

### Backend

| File | Perubahan |
|---|---|
| `backend/app/Models/User.php` | Tambah 12 kolom lokasi ke fillable, cast lat/lng ke float, method `hasCompleteLocation()` |
| `backend/app/Http/Controllers/ProfileController.php` | Tambah method `updateLocation()` untuk Customer, `buildPayload()` sertakan `location{...is_complete}` |
| `backend/app/Http/Controllers/OrderController.php` | `store()`: hapus semua validasi field lokasi dari request, cek `hasCompleteLocation()`, salin lokasi dari profil sebagai snapshot; `quote()`: ETA pakai koordinat profil dari DB |
| `backend/routes/api.php` | Tambah `PATCH /profile/location` |
| `backend/database/seeders/ProfileSeeder.php` | Tambah lokasi lengkap untuk `customer@qiw.test`; `siti@qiw.test` sengaja tanpa lokasi (contoh kasus blokir) |
| `backend/tests/Feature/OrderCheckoutAndXenditTest.php` | Update: set lokasi di `setUp`, hapus field lokasi dari `validOrderPayload` |

### Frontend

| File | Perubahan |
|---|---|
| `frontend/src/features/profile/components/LocationPicker.jsx` | **Baru** — RegionSelect bertingkat + alamat detail + patokan + tombol geolokasi browser |
| `frontend/src/features/profile/pages/CustomerProfilePage.jsx` | Tambah section "Lokasi pengiriman pesanan" dengan `LocationPicker` |
| `frontend/src/features/orders/pages/OrderCheckoutPage.jsx` | Ditulis ulang: hapus semua form alamat (RegionSelect, addressDetail, koordinat manual). Pratinjau alamat dari profil. Blokir submit bila tidak lengkap. Hanya "Catatan untuk Mitra" yang tersisa |
| `frontend/src/features/profile/api.js` | Tambah `updateLocationRequest` |
| `frontend/src/features/orders/api.js` | Hapus `customer_lat/lng` dari `getOrderQuoteRequest` |

---

## Tahap C — Kompensasi Customer Tidak Ada di Lokasi (`aa8fce9`)

### Latar Belakang dan Batasan Desain

Versi ini hanya mengimplementasikan alur dasar sesuai instruksi ("versi ringkas"). **Yang sengaja dilewati:** foto bukti klaim, jejak chat sebagai syarat, mekanisme bantahan Customer, perpanjangan waktu, dan penghitung pelanggaran.

**Jaminan kejujuran saat ini hanya lewat:**
1. Verifikasi **radius lokasi** saat Mitra menekan "Saya Sudah Tiba" dan saat mengajukan klaim
2. **Waktu tunggu** minimum sebelum klaim aktif
3. Peringatan sanksi yang ditampilkan di UI Mitra

**Perlakuan komisi atas kompensasi:** Kompensasi dihitung dari DP (bukan total order), dikreditkan ke saldo Mitra dengan tipe `partner_compensation` **tanpa memotong komisi platform**. Alasan: kompensasi adalah ganti rugi waktu Mitra, bukan pendapatan dari layanan yang diselesaikan — komisi platform tidak berlaku.

### Migrasi

| File | Perubahan |
|---|---|
| `2026_12_12_143146_add_partner_arrived_fields_to_orders_table.php` | **Baru** — 8 kolom ke `orders` + 4 `app_settings` baru |

**Kolom baru di `orders`:**

| Kolom | Tipe | Keterangan |
|---|---|---|
| `partner_arrived_at` | timestamp | Waktu Mitra menekan "Saya Sudah Tiba" |
| `arrived_latitude/longitude` | decimal(10,7) | Koordinat Mitra saat tiba |
| `arrived_distance_meters` | integer | Jarak Mitra ke lokasi order saat tiba |
| `customer_at_location` | boolean | True setelah Customer menekan "Saya sudah di lokasi" |
| `waiting_timeout_at` | timestamp | `partner_arrived_at + customer_wait_minutes` |
| `customer_absent_claimed_at` | timestamp | Waktu Mitra mengajukan klaim |
| `no_show_auto_cancelled_at` | timestamp | Waktu auto-cancel terjadi |

**App settings baru:**

| Key | Nilai awal | Keterangan |
|---|---|---|
| `partner_arrival_radius_meters` | 200 | Radius maksimum Mitra dari lokasi (meter) |
| `customer_wait_minutes` | 15 | Waktu tunggu Customer (menit) |
| `compensation_percent_of_dp` | 50 | Persentase DP sebagai kompensasi Mitra (%) |
| `no_show_auto_cancel_minutes` | 60 | Waktu tambahan sebelum auto-cancel (menit) |

**Nilai kecil untuk pengujian cepat** (ubah via tinker atau tabel `app_settings`):

```bash
# Waktu tunggu 1 menit, radius 2 km, auto-cancel 2 menit
php artisan tinker --execute '
  App\Models\AppSetting::set("customer_wait_minutes", "1");
  App\Models\AppSetting::set("partner_arrival_radius_meters", "2000");
  App\Models\AppSetting::set("no_show_auto_cancel_minutes", "2");
'
```

### Backend

| File | Perubahan |
|---|---|
| `backend/app/Services/OrderStateService.php` | Tambah transisi `on_the_way→partner_arrived`, `partner_arrived→in_progress\|cancelled` |
| `backend/app/Models/Order.php` | Tambah 8 kolom baru ke fillable dan casts |
| `backend/app/Http/Controllers/PartnerOrderController.php` | Tambah `arrive()`, `claimAbsent()`; update `startWork()` hanya dari `partner_arrived`; update `cancelByPartner()` terima kedua status; update `tabCounts()` dan `formatForPartner()` |
| `backend/app/Http/Controllers/OrderController.php` | Tambah `customerAtLocation()`; update `tabCounts()`, `index()`, `show()`, `formatOrder()` |
| `backend/app/Jobs/AutoCancelNoShowOrderJob.php` | **Baru** — auto-cancel tanpa kompensasi, refund penuh DP |
| `backend/app/Http/Controllers/TermsController.php` | Tambah ketentuan waktu tunggu & kompensasi, naikan versi ke `1.1` |
| `backend/routes/api.php` | Tambah 3 route baru |

**Route baru:**

| Method | Path | Fungsi |
|---|---|---|
| POST | `/partner/orders/{code}/arrive` | Mitra tiba — cek radius, mulai countdown |
| POST | `/partner/orders/{code}/claim-absent` | Klaim Customer tidak ada |
| POST | `/orders/{code}/customer-at-location` | Customer konfirmasi keberadaan |

**Alur keuangan klaim:**
- **Order DP (xendit):** kompensasi = `floor(dp_amount × compensation_percent_of_dp / 100)` dikreditkan ke `partner_ledger` tipe `partner_compensation`; sisa = `dp_amount - kompensasi` direfund ke Customer via `ProcessRefundJob` (idempoten)
- **Order tunai:** dibatalkan tanpa kompensasi dan tanpa refund

### Frontend

| File | Perubahan |
|---|---|
| `frontend/src/features/orders/pages/CustomerOrderDetailPage.jsx` | Tambah panel "Mitra Sudah Tiba": `waitCountdown`, info kompensasi, tombol "Saya sudah di lokasi" |
| `frontend/src/features/orders/pages/PartnerOrderDetailPage.jsx` | Ganti "Mulai Pekerjaan" (dari `on_the_way`) dengan "Saya Sudah Tiba"; panel `partner_arrived` dengan countdown, klaim terkunci sebelum timeout, tombol klaim merah dengan peringatan sanksi |
| `frontend/src/features/orders/components/OrderStatusBadge.jsx` | Tambah `partner_arrived`, `pending_customer_confirm`, `refunded` |
| `frontend/src/features/orders/api.js` | Tambah `partnerArriveRequest`, `claimAbsentRequest`, `customerAtLocationRequest` |

---

## Hasil Verifikasi Akhir

| Item | Hasil |
|---|---|
| `php artisan test --compact` (12 test, 69 assertion) | **Lulus** |
| `vendor/bin/pint --dirty` | **Passed** |
| `npm run build` | **Berhasil** (exit 0) |
| `php artisan db:seed` | **Bersih** (tanpa pesanan) |
| `php artisan migrate --no-interaction` | **Semua migrasi berhasil** |

**Uji regresi singkat (manual):**

| Fitur | Status |
|---|---|
| Login Customer/Mitra/Admin | Tidak terganggu |
| Katalog dan pencarian | Tidak terganggu |
| Checkout (tanpa form alamat) | Berfungsi — pratinjau lokasi dari profil |
| Blokir checkout bila lokasi belum lengkap | Berfungsi — HTTP 422 + tautan ke Profil |
| Halaman saldo Mitra 3 tab | Berfungsi — data dari seeder `WithdrawalSeeder` |
| Tab "Dalam Perjalanan" mencakup `partner_arrived` | Berfungsi |
| `startWork` hanya dari `partner_arrived` | Berfungsi |
| Chat, profil, penarikan, webhook | Tidak terganggu |

---

## Keterbatasan dan Saran Tahap Berikutnya

1. **Verifikasi foto klaim** — saat ini klaim hanya dijaga radius + waktu tunggu. Tambah wajib foto saat klaim untuk mencegah penyalahgunaan.
2. **Bantahan Customer** — Customer tidak dapat membantah klaim Mitra. Perlu panel Admin untuk sengketa.
3. **Geocoding alamat profil** — perubahan alamat teks Customer tidak memperbarui koordinat otomatis (geocoding tidak diimplementasikan). Koordinat hanya diperbarui via tombol "Gunakan lokasi saat ini".
4. **Halaman saldo rinci Mitra** — kolom `address` dan `city` di `partner_profiles` tidak dipakai di endpoint baru. Dapat ditampilkan di detail transaksi bila diperlukan.
5. **Penarikan untuk tipe `partner_compensation`** — saldo dari kompensasi sudah masuk ledger dan dapat langsung ditarik, tidak perlu kode khusus.
6. **Perpanjangan waktu tunggu** — belum ada. Customer tidak dapat meminta waktu tambahan.
7. **Penghitung pelanggaran** — klaim palsu hanya diberi peringatan teks. Perlu counter di DB dan mekanisme sanksi otomatis.

---

*Laporan penyempurnaan lanjutan ditulis 12 Desember 2026.*


---

# Laporan Fitur Ulasan — Branch `ulasan`

> Branch: `ulasan` (dibuat dari `order`). Dikerjakan dalam 2 tahap terpisah.
> Semua tahap di-commit terpisah setelah lolos uji. Tidak ada push atau merge ke `main`.
> `php artisan test --compact`: 21/21 lulus (90 assertion). `npm run build`: bersih (exit 0).

---

## Status Per Tahap

| Tahap | Deskripsi | Commit |
|---|---|---|
| A | Backend: migrasi, ReviewController, formatOrder, settle | `9b06af3` |
| B | Frontend: API calls, panel ulasan di CustomerOrderDetailPage | `e5e7511` |

---

## Tahap A — Backend Ulasan (`9b06af3`)

### Desain

Ulasan dikaitkan ke `order` agar satu order hanya bisa diulas satu kali. Ulasan tetap terikat ke `service_id` agar tampil di halaman katalog. Kolom `order_id` nullable sehingga ulasan lama dari seeder tidak terkena constraint.

### Migrasi

| File | Perubahan |
|---|---|
| `2026_12_13_025151_add_order_id_to_reviews_table.php` | Tambah `order_id` nullable + unique ke tabel `reviews` |

### Model

| File | Perubahan |
|---|---|
| `backend/app/Models/Review.php` | Tambah `order_id` ke fillable, relasi `order()` |
| `backend/app/Models/Order.php` | Tambah relasi `review()` HasOne |

### Controller dan Route

| File | Perubahan |
|---|---|
| `backend/app/Http/Controllers/ReviewController.php` | **Baru** — `show()` dan `store()` |
| `backend/routes/api.php` | Tambah `GET /orders/{code}/review` dan `POST /orders/{code}/review` |
| `backend/app/Http/Controllers/OrderController.php` | Load relasi `review`, tambah `review` dan `can_review` di `formatOrder()` |
| `backend/app/Services/OrderStateService.php` | `settle()` set `flagged_for_review = true` pada order yang diselesaikan |

**Guard di ReviewController::store():**
- Hanya Customer pemilik order (HTTP 403 bila bukan)
- Order harus berstatus `completed` (HTTP 422 bila belum)
- Satu order satu ulasan (HTTP 422 bila sudah ada)
- Rating wajib 1-5

**can_review:** dihitung di `formatOrder()` menggunakan `auth()->id()` agar benar untuk siapapun yang membuka order detail.

### Test

| File | Perubahan |
|---|---|
| `backend/tests/Feature/ReviewTest.php` | **Baru** — 9 test, 21 assertion (semua lulus) |

---

## Tahap B — Frontend Ulasan (`e5e7511`)

### API

| File | Perubahan |
|---|---|
| `frontend/src/features/orders/api.js` | Tambah `getOrderReviewRequest`, `submitOrderReviewRequest` |

### UI

| File | Perubahan |
|---|---|
| `frontend/src/features/orders/pages/CustomerOrderDetailPage.jsx` | Panel ulasan di bagian completed order |

**Panel ulasan:**
- Hanya tampil bila `order.status === 'completed'`
- Bila `order.can_review === true`: form bintang interaktif (1-5) + textarea komentar opsional + tombol "Kirim Ulasan"
- Bila `order.review` sudah ada: tampilkan bintang read-only dan komentar
- Hover effect pada bintang menggunakan state `reviewHover`

---

## Keputusan Desain

**Ulasan per order, bukan per layanan:** Setiap order yang selesai mendapat slot ulasan tersendiri. Ini lebih jujur (Customer bisa mengulas pengalaman spesifik) dan mencegah ulasan ganda untuk Mitra yang sama.

**Ulasan lama dari seeder:** `order_id` nullable sehingga ulasan dari `ServiceSeeder` tetap valid dan tampil di katalog.

**can_review di formatOrder:** Dihitung langsung di backend menggunakan `auth()->id()` agar tidak ada logika ganda di frontend.

**flagged_for_review:** Di-set `true` di `OrderStateService::settle()` untuk semua order yang selesai, bukan hanya yang jaraknya jauh. Ini memastikan Customer selalu terprompt untuk mengulas.

---

## Hasil Verifikasi

| Item | Hasil |
|---|---|
| `php artisan test --compact` (21 test, 90 assertion) | **Lulus** |
| `vendor/bin/pint --dirty` | **Passed** |
| `npm run build` | **Berhasil** (exit 0) |
| `php artisan migrate` | **Berhasil** |

**Uji regresi singkat (manual):**

| Fitur | Status |
|---|---|
| Ulasan lama di katalog dan detail layanan | Tidak terganggu (order_id null) |
| Panel ulasan muncul di order completed | Berfungsi |
| Form bintang submit dan reload | Berfungsi |
| Ulasan ganda diblokir 422 | Berfungsi |
| Mitra/Customer lain diblokir 403 | Berfungsi |
| Order aktif diblokir 422 | Berfungsi |

---

## Keterbatasan

1. **Edit/hapus ulasan** — belum ada endpoint. Customer tidak dapat mengubah ulasan yang sudah dikirim.
2. **Notifikasi ke Mitra** — belum ada notifikasi realtime/push saat ulasan baru masuk.
3. **Balasan Mitra** — Mitra tidak dapat membalas ulasan.
4. **Filter ulasan per layanan** — endpoint `/services/{slug}/reviews` sudah ada dan mendukung pagination. Ulasan baru dari order akan muncul di sana secara otomatis.

---

*Laporan fitur ulasan ditulis 13 Desember 2026.*
