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
