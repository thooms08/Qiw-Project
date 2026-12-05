# REPORT.md - Laporan Pengembangan Tahap 1 QIW

> Ditulis oleh AI Agent setelah seluruh pengembangan dan pengujian selesai.
> Status mencerminkan kondisi kode sebenarnya.

---

## 1. Ringkasan Pekerjaan

Tahap ini membangun fitur sisi **Customer** pada platform jasa harian on-demand QIW, mulai dari titik setelah login hingga halaman detail katalog layanan. Fitur pemesanan, pembayaran, dan chat **tidak** dibangun pada tahap ini.

### Status akhir

| Bagian | Status |
|---|---|
| Migrasi & model database | Selesai |
| Seeder data dummy lengkap | Selesai |
| Endpoint API (beranda, katalog, pencarian, detail) | Selesai |
| Beranda customer + popup izin lokasi | Selesai |
| Halaman pencarian AJAX | Selesai |
| Halaman daftar katalog (filter, urutan, satuan tarif) | Selesai |
| Halaman detail layanan (slug, kalkulator, ulasan) | Selesai |
| Navigasi (bottom nav mobile + top nav desktop) | Selesai |
| Responsif (mobile / tablet / desktop) | Selesai |
| Motion & micro-interaction | Selesai |
| Layanan mitra pending tidak muncul di katalog | Selesai |
| Uji end-to-end otomatis (21 skenario) | 21/21 lulus |
| REPORT.md | Dokumen ini |

---

## 2. Daftar Perubahan Lengkap

### 2.1 Migrasi Database

Semua migrasi baru dibuat pada `2026_12_01_*`:

| File | Status | Penjelasan |
|---|---|---|
| `2026_12_01_133512_create_categories_table.php` | Baru | Tabel kategori (3 tingkat risiko: low/medium/high), syarat min foto/video/sertifikat, flag `requires_admin_verification`. |
| `2026_12_01_133513_create_service_types_table.php` | Baru | Jenis layanan di dalam kategori (kuli bangunan, supir, dll). Slug unik, ikon, sort_order. |
| `2026_12_01_133514_create_partner_profiles_table.php` | Baru | Profil mitra: biodata, koordinat lat/lng, status verifikasi (`verified`/`pending`/`rejected`), jumlah pekerjaan selesai. Index pada `(latitude, longitude)` dan `verification_status`. |
| `2026_12_01_133515_create_partner_media_table.php` | Baru | Media bukti mitra (foto & video), dengan `duration_seconds` untuk video. Index pada `(user_id, type)`. |
| `2026_12_01_133516_create_partner_certificates_table.php` | Baru | Sertifikasi mitra (SIM, sertifikat keahlian, dsb). |
| `2026_12_01_133517_create_services_table.php` | Baru | Tabel layanan katalog: `price_amount`, `price_unit` (minute/hour/day), `min_duration`, `photos` (JSON), `rating_avg`, `reviews_count`. Index pada `price_amount`, `rating_avg`, `views_count`, `is_featured`. |
| `2026_12_01_133518_create_reviews_table.php` | Baru | Ulasan customer terhadap layanan. Unique constraint `(service_id, user_id)`. |

### 2.2 Model & Relasi

| File | Status | Penjelasan |
|---|---|---|
| `app/Models/Category.php` | Baru | Kategori dengan casts boolean/integer, relasi `serviceTypes()`, helper `riskLabel()`. |
| `app/Models/ServiceType.php` | Baru | Jenis layanan, relasi `category()` dan `services()`. |
| `app/Models/PartnerProfile.php` | Baru | Profil mitra, relasi `user()`, `media()`, `certificates()`, helper `isVerified()`. |
| `app/Models/PartnerMedia.php` | Baru | Media mitra, relasi `user()`. |
| `app/Models/PartnerCertificate.php` | Baru | Sertifikasi mitra, relasi `user()`. |
| `app/Models/Service.php` | Baru | Model layanan lengkap: scope `verifiedPartner()`, `published()`, method `priceRates()` (konversi tarif ke menit/jam/hari), `estimateCost()`, `refreshRatingAggregates()`. |
| `app/Models/Review.php` | Baru | Ulasan, relasi `service()` dan `user()`. |
| `app/Models/User.php` | Diubah | Ditambah relasi `profile()` (hasOne PartnerProfile) dan `services()` (hasMany Service). |

### 2.3 Controller, Resource & Helper

| File | Status | Penjelasan |
|---|---|---|
| `app/Http/Controllers/CatalogController.php` | Baru | Dua method: `home()` (data beranda) dan `index()` (daftar + filter + pagination). Filter mencakup kategori, jenis, jarak, harga, rating. Urutan: nearest/cheapest/rating/popular. Harga disamakan ke setara per jam untuk perbandingan yang adil. |
| `app/Http/Controllers/ServiceDetailController.php` | Baru | `show()` (detail lengkap via slug + distribusi ulasan) dan `reviews()` (pagination ulasan). |
| `app/Http/Resources/ServiceResource.php` | Baru | Transformer layanan yang mengekspos tarif per menit/jam/hari, data partner, jarak bila ada. |
| `app/Support/Geo.php` | Baru | Fungsi haversine PHP (`distanceKm()`) dan SQL (`haversineSql()`) untuk jarak koordinat. |
| `app/Providers/AppServiceProvider.php` | Diubah | Tambah `Carbon::setLocale('id')` agar tanggal ulasan tampil dalam bahasa Indonesia. |
| `config/app.php` | Diubah | `APP_LOCALE` default diubah ke `'id'`. |

### 2.4 Route API

| File | Status | Penjelasan |
|---|---|---|
| `routes/api.php` | Diubah | Ditambah 4 endpoint katalog (lihat bagian 5). |

### 2.5 Seeder

| File | Status | Penjelasan |
|---|---|---|
| `database/seeders/DatabaseSeeder.php` | Diubah | Memanggil 3 seeder baru secara berurutan (CatalogSeeder, PartnerSeeder, ServiceSeeder). |
| `database/seeders/CatalogSeeder.php` | Baru | Seed 3 kategori dan 9 jenis layanan sesuai INSTRUCTURE.md. Idempoten (`updateOrCreate`). |
| `database/seeders/PartnerSeeder.php` | Baru | 12 akun mitra dengan profil, koordinat, media, dan sertifikasi. 10 `verified`, 2 `pending` untuk membuktikan filter. Idempoten. |
| `database/seeders/ServiceSeeder.php` | Baru | 33 layanan, 131 ulasan, 5 akun customer dummy. Tarif bervariasi (menit/jam/hari). Idempoten. |

### 2.6 Frontend

#### Dependensi baru

| Paket | Versi | Alasan |
|---|---|---|
| `motion` | ^14.14.0 | Animasi (bottom sheet, kartu, tab indikator, transisi halaman). Sesuai STYLE.md. |
| `lucide-react` | ^1.85.0 | Ikon konsisten dengan stroke 1.75-2px, menggantikan ikon inline di halaman baru. |

#### File baru atau diubah

| File | Status | Penjelasan |
|---|---|---|
| `src/App.jsx` | Diubah | Routing direfaktor ke nested routes. Customer area kini memakai `CustomerLayout` sebagai parent dengan `Outlet`. Route ditambah: `/katalog`, `/katalog/:slug`, `/cari`, `/pesanan`, `/profil`. |
| `src/customer/CustomerLayout.jsx` | Baru | Kerangka area customer. Bottom nav mobile (5 item) + top nav sticky desktop. `Outlet` untuk child routes. |
| `src/customer/pages/HomePage.jsx` | Baru | Beranda: header brand merah, sapaan personal, bar pencarian pill, quick links grid 4 kolom, daftar kategori, carousel layanan terdekat/rekomendasi/populer, section jelajahi jenis layanan. |
| `src/customer/pages/CatalogPage.jsx` | Baru | Daftar katalog: grid 1/2/3 kolom responsif, chip urutan, filter sheet, pemilih satuan tarif (SegmentedControl), infinite load more, animate presence. |
| `src/customer/pages/SearchPage.jsx` | Baru | Pencarian AJAX: debounce 400ms, pembatalan request lama (AbortController), saran jenis layanan saat kosong, hasil live, URL sinkron (bisa dibagikan), pemilih satuan. |
| `src/customer/pages/ServiceDetailPage.jsx` | Baru | Detail layanan: galeri foto dengan dot navigator animasi, kalkulator biaya (pilih satuan + durasi = estimasi real-time), profil mitra + sertifikasi, distribusi bintang ulasan, tombol pesan sebagai placeholder (toast). URL berbasis slug. |
| `src/customer/pages/ProfilPage.jsx` | Baru | Halaman profil: ringkasan akun + tombol keluar. |
| `src/customer/pages/PlaceholderPage.jsx` | Baru | Halaman placeholder untuk menu belum dibangun (pesanan, chat). Rapi, tanpa error. |
| `src/features/catalog/api.js` | Baru | Fungsi API: `getHomeRequest`, `getCatalogRequest`, `getServiceRequest`, `getReviewsRequest`. |
| `src/features/catalog/components/ServiceCard.jsx` | Baru | Kartu layanan reusable: variant `grid` (halaman katalog) dan `row` (carousel). Menampilkan gambar, satuan tarif aktif, jarak, rating, lencana verified. |
| `src/features/catalog/components/StarRating.jsx` | Baru | Komponen bintang rating dengan dukungan half-star. |
| `src/features/catalog/components/ServiceImage.jsx` | Baru | Gambar layanan dengan fallback ikon bila gagal dimuat. |
| `src/features/catalog/components/VerifiedBadge.jsx` | Baru | Lencana "Terverifikasi" biru. |
| `src/features/catalog/components/Skeletons.jsx` | Baru | Skeleton shimmer sesuai bentuk konten: `ServiceCardSkeleton`, `CatalogGridSkeleton`, `CarouselSkeleton`, `DetailSkeleton`. |
| `src/features/catalog/components/EmptyState.jsx` | Baru | Empty state dengan ilustrasi flat merah-kuning-biru. |
| `src/features/catalog/components/LocationPermissionSheet.jsx` | Baru | Sheet izin lokasi dengan penjelasan manfaat, tombol izinkan/tolak, loading state. |
| `src/features/catalog/components/FilterSheet.jsx` | Baru | Sheet filter: kategori, jenis layanan, jarak (bila lokasi aktif), rentang harga per jam, rating minimal. Draft state, reset, counter aktif. |
| `src/components/ui/BottomSheet.jsx` | Baru | Bottom sheet reusable dengan animasi spring, drag-to-close, backdrop, aria-modal. |
| `src/components/ui/SegmentedControl.jsx` | Baru | Segmented control dengan indikator bergeser (motion `layoutId`). |
| `src/components/layout/BottomNav.jsx` | Diubah | Ditambah pill latar di belakang ikon aktif, blur backdrop, 5 item navigasi customer. |
| `src/hooks/useGeolocation.js` | Baru | Hook izin lokasi: status idle/requesting/granted/denied/unavailable, persist ke localStorage, tidak popup ulang bila sudah ada pilihan. |
| `src/lib/format.js` | Baru | Util: `formatRupiah`, `formatCompactRupiah`, `formatDistance`, konstanta `UNIT_LABELS`, `UNIT_MINUTES`. |
| `src/lib/axios.js` | Diubah | Interceptor 401 diperbaiki agar tidak redirect saat request login gagal (kredensial salah). |
| `src/styles/global.css` | Diubah | Ditambah utility `.no-scrollbar` (sembunyikan scrollbar carousel) dan `@media prefers-reduced-motion`. |
| `vite.config.js` | Diubah | Port dev server diubah ke 5174, proxy backend ke port 8010. |

---

## 3. Penjelasan Fitur per Bagian

### Popup izin lokasi
Saat beranda dibuka pertama kali (`localStorage` belum punya pilihan), `useGeolocation` menandai `shouldShowPrompt = true` yang memunculkan `LocationPermissionSheet`. Customer bisa klik "Izinkan lokasi" (memanggil `navigator.geolocation.getCurrentPosition`) atau "Nanti saja" (menyimpan pilihan `denied`). Pilihan disimpan di `localStorage` sehingga popup tidak muncul lagi pada kunjungan berikutnya. Bila ditolak, aplikasi tetap berfungsi penuh tanpa fitur jarak; muncul panel kecil "Lokasi belum aktif" dengan tombol coba lagi.

### Grid beranda
Grid beranda terdiri dari 4 aksi cepat (Terdekat, Populer, Rating terbaik, Termurah) sebagai tombol navigasi langsung ke katalog dengan filter/urutan terkait. Di bawahnya ada daftar 3 kategori besar, lalu carousel horizontal "Terdekat dari kamu" (hanya bila lokasi diizinkan), "Rekomendasi untukmu" (layanan unggulan), dan grid "Sedang ramai dicari" (layanan terpopuler). Desain grid 4 kolom dipilih karena 4 aksi cepat adalah jumlah paling umum di aplikasi jasa on-demand (lihat GoPay, Grab, Gojek), cukup untuk satu baris tanpa scroll, dan mencerminkan mode penggunaan utama customer.

### Navigasi (bottom nav & top nav)
Mobile menggunakan bottom nav 5 item (Beranda, Katalog, Cari, Pesanan, Profil) dengan pill latar biru di belakang ikon aktif dan backdrop blur sesuai STYLE.md. Desktop menggunakan sticky top bar dengan item navigasi teks, disembunyikan di mobile dengan `lg:hidden`/`hidden lg:block`. Pembagian 5 item mencerminkan alur utama customer: temukan layanan (beranda, katalog, cari), kelola pesanan, kelola akun.

### Pencarian AJAX
Input ter-debounce 400ms sebelum memicu request. Setiap perubahan query membatalkan request sebelumnya lewat `AbortController`. Kata kunci tersinkron ke URL (`?q=...`) sehingga bisa dibagikan dan tombol kembali browser berfungsi normal. Saat kolom kosong tampil chip saran jenis layanan. Backend mencari di kolom `title`, `description`, nama `serviceType`, nama `category`, dan nama `partner`.

### Filter & urutan katalog
Filter (kategori, jenis, jarak, harga, rating) dikelola lewat `FilterSheet` dengan draft state - perubahan baru diterapkan setelah "Terapkan". URL search params diperbarui dan dijadikan sumber kebenaran tunggal. Harga di-normalize ke setara per jam di SQL (`CASE price_unit`) agar perbandingan antar satuan adil. Urutan `nearest` dinonaktifkan bila lokasi belum diizinkan.

### Tarif dinamis (menit/jam/hari)
Backend menyimpan `price_amount` dan `price_unit` (basis), lalu `Service::priceRates()` mengonversi ke tiga satuan sekaligus via tarif per menit sebagai basis perantara. `ServiceResource` mengekspos `per_minute`, `per_hour`, `per_day`. Frontend menerima ketiga nilai dan hanya memilih mana yang ditampilkan sesuai pilihan `unit` pada `SegmentedControl`. Kalkulator detail mengalikan `rate × duration` secara real-time di klien, sehingga tidak perlu request tambahan.

### Halaman detail via slug
URL `GET /api/services/{slug}` mengembalikan data lengkap termasuk galeri, profil mitra, sertifikasi, 5 ulasan pertama, dan distribusi bintang. Tambahan ulasan dimuat on-demand lewat `GET /api/services/{slug}/reviews?page=N`. Slug tidak ditemukan mengembalikan HTTP 404 JSON; frontend menampilkan halaman not found yang rapi tanpa error konsol.

### Layanan mitra pending tidak muncul
Scope `verifiedPartner()` pada model `Service` menggunakan `whereHas('partner.profile', fn => where('verification_status', 'verified'))`. Kategori umum otomatis `verified` di seeder, sehingga seluruh layanannya langsung muncul. Kategori menengah dan tinggi harus `verified` oleh admin; 2 mitra dengan status `pending` (Siti & Andi) tidak muncul di katalog.

---

## 4. Keputusan Desain & Alasan

### Grid 4 aksi cepat di beranda
Dipilih karena (1) 4 mode pencarian utama (terdekat, populer, rating, termurah) langsung mencerminkan keputusan customer saat membuka beranda, (2) 4 ikon dalam satu baris tanpa scroll adalah pola standar aplikasi jasa mobile terkini, (3) setiap item mengarah ke katalog dengan filter/urutan siap pakai sehingga tidak perlu langkah ekstra.

### Slug sebagai pengenal URL
Slug dipilih atas id/UUID karena lebih SEO-friendly, bisa dibaca manusia, dan lebih aman (tidak mengekspos urutan database). Slug di-generate dari title layanan dan dijaga unique di DB.

### Tarif per menit sebagai basis konversi
Menit adalah satuan terkecil yang dapat dipahami. Konversi naik (ke jam/hari) dilakukan dengan pembulatan ke atas (`ceil`) untuk memastikan mitra tidak pernah dibayar kurang dari tarif yang ditetapkan. Ini konsisten antara backend (`priceRates()`) dan frontend (`per_minute × 60` dll).

### Harga disamakan ke per jam untuk filter
Filter `price_min`/`price_max` menggunakan satuan per jam sebagai titik tengah (bukan per menit yang terlalu kecil, bukan per hari yang terlalu besar). Normalisasi dilakukan via SQL `CASE` agar dapat dipakai langsung di `WHERE` tanpa memuat semua baris ke PHP.

### Single-session token
Backend menghapus semua token lama saat login (`$user->tokens()->delete()`). Ini mencegah konflik saat dua konteks browser bersamaan (seperti dalam uji e2e). Interceptor 401 diperbaiki agar tidak redirect saat request `/auth/login` mengembalikan 422 (kredensial salah).

### Filter sheet dengan draft state
Filter tidak langsung diterapkan saat chip diklik - customer perlu klik "Terapkan". Ini mencegah request berulang saat customer memilih beberapa filter sekaligus dan memberikan tombol "Reset" yang jelas.

---

## 5. Struktur Data & Kontrak API

### Skema tabel relevan

```
categories            id, name, slug, risk_level, requires_admin_verification, min_photos, min_videos, min_certificates, sort_order
service_types         id, category_id, name, slug, icon, sort_order
partner_profiles      id, user_id, bio, address, city, latitude, longitude, photo_url, experience_years, completed_jobs, verification_status, verified_at
partner_media         id, user_id, type(photo|video), url, duration_seconds
partner_certificates  id, user_id, title, url, description
services              id, user_id, service_type_id, title, slug, description, area, price_amount, price_unit(minute|hour|day), min_duration, photos(json), video_url, is_featured, views_count, is_published, rating_avg, reviews_count
reviews               id, service_id, user_id, rating, comment
users                 id, name, email, role(customer|partner), ...
```

### Daftar endpoint

| Method | Path | Auth | Keterangan |
|---|---|---|---|
| `POST` | `/api/auth/login` | - | Login, kembalikan `{user, token}` |
| `POST` | `/api/auth/logout` | Bearer | Cabut token aktif |
| `GET` | `/api/auth/me` | Bearer | Data user sesi aktif |
| `GET` | `/api/home` | - | Data beranda (kategori, unggulan, populer, terdekat) |
| `GET` | `/api/catalog` | - | Daftar katalog dengan filter & pagination |
| `GET` | `/api/services/{slug}` | - | Detail layanan lengkap |
| `GET` | `/api/services/{slug}/reviews` | - | Ulasan layanan (pagination) |

#### Contoh: `GET /api/home?lat=-7.79&lng=110.37`
```json
{
  "categories": [{ "name": "Kategori Umum", "slug": "umum", "types": [...] }],
  "featured": [ { "slug": "...", "title": "...", "price": { "per_hour": 32000, ... }, "rating": {...} } ],
  "popular": [...],
  "nearest": [...]
}
```

#### Contoh: `GET /api/catalog?category=umum&sort=rating&per_page=9`
```json
{
  "data": [{ "slug": "...", "title": "...", "partner": { "is_verified": true, ... }, "price": { "per_minute": 534, "per_hour": 32001, "per_day": 768000 }, "distance_km": null }],
  "meta": { "current_page": 1, "last_page": 2, "per_page": 9, "total": 13, "has_more": true },
  "has_coords": false
}
```

#### Contoh: `GET /api/services/servis-ac-cuci-isi-freon`
```json
{
  "service": { "slug": "servis-ac-cuci-isi-freon", "title": "Servis AC Cuci & Isi Freon", "photos": [...], "price": { "base_amount": 55000, "base_unit": "hour", "per_minute": 917, "per_hour": 55000, "per_day": 1320000 }, "rating": { "avg": 4.5, "reviews": 6 } },
  "partner": { "name": "Hendra Gunawan", "is_verified": true, "certificates": [...], "media": [...] },
  "reviews": { "list": [...], "distribution": { "5": 3, "4": 3, "3": 0, "2": 0, "1": 0 }, "avg": 4.5, "total": 6 }
}
```

---

## 6. Data Dummy

### Kategori & jenis layanan (dari CatalogSeeder)

| Kategori | Risiko | Verifikasi admin | Jenis layanan |
|---|---|---|---|
| Kategori Umum | Low | Tidak | Kuli Bangunan, Kuli Serabutan, Kuli Angkut |
| Kategori Menengah | Medium | Ya | Perawatan & Pelayanan, Supir Kendaraan, Servis Elektronik & Mesin |
| Kategori Berisiko Tinggi | High | Ya | Kesehatan & Pelayanan, Teknologi & Pemrograman, Manajemen & Akuntansi |

### Statistik seeder

| Entitas | Jumlah |
|---|---|
| Kategori | 3 |
| Jenis layanan | 9 |
| Mitra (partner) | 12 (10 `verified`, 2 `pending`) |
| Layanan | 33 (31 tampil di katalog, 2 milik mitra pending) |
| Ulasan | 131 |
| Customer | 5 |

### Akun dummy (password semua: `password`)

| Email | Nama | Role | Keterangan |
|---|---|---|---|
| `customer@qiw.test` | Budi Santoso | Customer | Akun utama untuk testing |
| `ratna@qiw.test` | Ratna Kumala | Customer | Customer kedua (hindari konflik single-session) |
| `dimas@qiw.test` | Dimas Prakoso | Customer | - |
| `laras@qiw.test` | Laras Widuri | Customer | - |
| `farhan@qiw.test` | Farhan Maulana | Customer | - |
| `slamet@qiw.test` | Slamet Riyadi | Partner | Verified, Kategori Umum |
| `agus@qiw.test` | Agus Prasetyo | Partner | Verified, Kategori Menengah |
| `hendra@qiw.test` | Hendra Gunawan | Partner | Verified, Kategori Menengah |
| `maya@qiw.test` | Maya Anggraini | Partner | Verified, Kategori Tinggi |
| `rizky@qiw.test` | Rizky Pratama | Partner | Verified, Kategori Tinggi |
| `siti@qiw.test` | Siti Rahmawati | Partner | **Pending** - layanan tidak tampil |
| `andi@qiw.test` | Andi Saputra | Partner | **Pending** - layanan tidak tampil |

### Sumber gambar
Gambar profil mitra: `https://i.pravatar.cc/300?img=N` (stabil, publik).
Gambar layanan: `https://picsum.photos/seed/{slug}/{w}/{h}` (stabil, deterministik per slug).
Video contoh: `https://www.w3schools.com/html/mov_bbb.mp4` (publik, >= 15 detik).
Fallback gambar gagal dimuat: komponen `ServiceImage` menampilkan ikon `ImageOff` dari lucide-react.

---

## 7. Cara Menjalankan & Menguji

### Setup dari database kosong

```bash
# Backend
cd backend
composer install
cp .env.example .env        # Edit DB_* sesuai setup MySQL lokal
php artisan key:generate
php artisan migrate:fresh --seed

# Frontend
cd frontend
npm install
```

### Jalankan server pengembangan

```bash
# Terminal 1 - Backend (port 8010)
cd backend
php artisan serve --port=8010

# Terminal 2 - Frontend (port 5174)
cd frontend
npm run dev
```

Buka: `http://localhost:5174`

### Skenario pengujian yang sudah diverifikasi

| Skenario | Hasil |
|---|---|
| Login dengan akun valid (`customer@qiw.test`) | Berhasil, redirect ke beranda |
| Login dengan password salah | Error ditampilkan, tetap di halaman login |
| Akses `/` tanpa login | Dialihkan ke `/login` |
| Popup izin lokasi muncul di beranda (pertama kali) | Tampil |
| Izinkan lokasi - section "Terdekat dari kamu" muncul | Tampil dengan jarak |
| Tolak lokasi - aplikasi tetap berfungsi | Ya, panel "Aktifkan lokasi" tampil |
| Katalog: 9 kartu per halaman default | Ya |
| Katalog: ganti satuan ke per hari | Harga berubah ke per hari |
| Katalog: urut termurah | Berhasil (normalized ke per jam) |
| Katalog: filter kategori umum | 13 layanan |
| Katalog: muat lebih banyak | Kartu bertambah |
| Katalog: filter rating 4,5+ | Berhasil |
| Layanan mitra `pending` tidak muncul | Dikonfirmasi (Siti & Andi tidak muncul) |
| Detail layanan via slug | Tampil lengkap |
| Lencana "Terverifikasi" muncul di detail | Ya |
| Kalkulator biaya: ganti satuan + durasi | Estimasi berubah real-time |
| Tombol "Pesan sekarang" menampilkan toast placeholder | Ya |
| Slug tidak ditemukan (`/katalog/tidak-ada`) | Halaman not found rapi (bukan blank/crash) |
| Pencarian "supir" - hasil live muncul | 3 hasil |
| URL pencarian tersinkron (`?q=supir`) | Ya |
| Pencarian tanpa hasil | Empty state tampil |
| Desktop viewport - top nav tampil | Ya |
| Tidak ada error konsol selain 404 (slug tak ada) dan 422 (skenario login salah) | Dikonfirmasi |

---

## 8. Kepatuhan terhadap Instruksi (INSTRUCTURE.md)

| Poin instruksi | Status | Catatan |
|---|---|---|
| Baca seluruh file lampiran sebelum coding | Selesai | STYLE.md, PROJECT-STRUCTURE.md, INSTRUCTURE.md, skill AI backend |
| Pelajari struktur project yang ada | Selesai | Backend + frontend dieksplorasi penuh via sub-agent |
| Ikuti STYLE.md | Selesai | Token warna, radius, spacing, tipografi, motion sesuai panduan |
| Seeder: 3 kategori, 9 jenis, risiko rendah/menengah/tinggi | Selesai | Persis sesuai tabel di bagian 2 INSTRUCTURE.md |
| Seeder: syarat bukti mitra sesuai kategori | Selesai | 3/4/5 foto, 1/1/2 video, 0/1/2 sertifikat |
| Verifikasi otomatis kategori umum | Selesai | `verified_at` langsung diisi, tidak butuh admin |
| Mitra menengah/tinggi mayoritas approved, sebagian pending | Selesai | 10 verified, 2 pending |
| Gambar valid + fallback | Selesai | picsum.photos + pravatar + fallback `ImageOff` |
| Seeder idempoten | Selesai | Semua `updateOrCreate` |
| Endpoint beranda (kategori, jenis, unggulan, terdekat) | Selesai | `GET /api/home` |
| Endpoint katalog + filter + urutan + pagination | Selesai | `GET /api/catalog` |
| Endpoint pencarian AJAX | Selesai | Parameter `q` di `/api/catalog` |
| Endpoint detail via slug | Selesai | `GET /api/services/{slug}` |
| Tarif dinamis (menit/jam/hari) | Selesai | `priceRates()` di model, `price.per_*` di resource |
| Hitung jarak dari koordinat customer | Selesai | Haversine SQL, opsional bila lokasi tidak diizinkan |
| Slug sebagai pengenal URL | Selesai | Tidak ada id/UUID di URL publik |
| Validasi, pagination, N+1 prevention | Selesai | Eager load, inline validation, withQueryString |
| Popup izin lokasi di beranda | Selesai | `LocationPermissionSheet` via `useGeolocation` |
| Semua kondisi izin lokasi ditangani | Selesai | granted/denied/unavailable/timeout |
| Grid menu beranda rekomendasi | Selesai | 4 quick links + 3 kategori (alasan dijelaskan di bagian 4) |
| Bottom nav mobile + top nav desktop | Selesai | `CustomerLayout` |
| Halaman pencarian AJAX di halaman baru | Selesai | `/cari` dengan debounce, cancel, URL sinkron |
| Halaman daftar katalog: gambar, biaya dinamis, rating, jarak, filter, urutan | Selesai | `CatalogPage` |
| Halaman detail: galeri, profil mitra, kalkulator, ulasan | Selesai | `ServiceDetailPage` |
| Tombol pesan sebagai placeholder (tidak memicu error) | Selesai | Toast informasi |
| Slug tidak ditemukan: halaman not found rapi | Selesai | |
| Tidak ada error console (di luar 404/422 skenario uji) | Selesai | Dikonfirmasi e2e |
| Hanya sampai katalog, tidak membangun pemesanan/chat | Selesai | |
| Tidak merusak fitur yang sudah ada | Selesai | Login, logout, partner dashboard tetap berfungsi |
| REPORT.md dibuat | Selesai | Dokumen ini |

---

## 9. Keterbatasan, Masalah Diketahui & Saran Lanjutan

### Keterbatasan teknis

- **Single-session token**: setiap login menghapus semua token lama. Bila pengguna login dari dua perangkat, sesi pertama akan mati. Ini warisan dari `AuthController` yang ada dan tidak diubah. Solusi: hapus token berdasarkan nama/device, bukan semua.
- **Port tidak standar**: backend berjalan di port 8010 (8000 dipakai project lain di mesin yang sama). Vite proxy sudah dikonfigurasi. Untuk deployment, `VITE_API_URL` di `.env` cukup diisi domain backend.
- **Tarif per menit**: beberapa layanan yang diinput dengan `price_unit = minute` memiliki nilai per jam yang sangat besar (misal: keramik Rp 1.500/menit = Rp 90.000/jam). Ini valid secara teknis tapi mungkin terasa aneh. Rekomendasi: validasi backend agar input per menit wajib <= nilai wajar, atau beri peringatan di dashboard mitra saat input tarif.
- **Rating dummy**: ulasan di-seed secara acak. Beberapa layanan bisa memiliki `rating_avg = 0` bila semua reviewer diambil ulasan bintang rendah. Distribusi sudah diatur (layanan unggulan mendapat minimal rating 4), tapi tidak sempurna.
- **Galeri foto**: URL foto dari `picsum.photos` bersifat random per seed - tampak berbeda dari satu layanan ke layanan lain, tapi tidak tematik (foto sapi bisa muncul di layanan AC). Untuk produksi, foto asli dari mitra wajib.

### Utang teknis

- Tidak ada FormRequest class untuk validasi (backend masih inline `$request->validate`). Disarankan buat `StoreCatalogFilterRequest` dll untuk konsistensi.
- `app/Http/Resources/ServiceResource.php` belum dipakai lewat `::make()` di controller (dipanggil manual sebagai array) - bisa direfaktor.
- `tokens.css` di `src/styles/` adalah duplikat tidak terpakai, bisa dihapus.

### Saran untuk tahap berikutnya

1. **Pemesanan**: endpoint `POST /api/orders`, halaman konfirmasi pesanan, integrasi kalkulator biaya dari detail.
2. **Pembayaran**: integrasi gateway (Midtrans/Xendit), webhook konfirmasi.
3. **Chat real-time**: Laravel Reverb atau Pusher untuk komunikasi customer-mitra setelah pesanan dibuat.
4. **Dashboard mitra**: manajemen layanan, tambah/edit/hapus layanan katalog, upload media bukti, lihat pesanan masuk.
5. **Admin panel**: verifikasi mitra kategori menengah/tinggi, moderasi ulasan.
6. **SOS / darurat**: sesuai scope platform yang disebutkan di dokumen instruksi.
7. **PWA**: service worker untuk offline support, manifest sudah disiapkan di `index.html`.
8. **Notifikasi push**: integrasi dengan sistem pesanan.

---

*Laporan ini mencerminkan kondisi kode pada tanggal 1 Desember 2026. Semua fitur yang dinyatakan "selesai" telah diuji secara otomatis dengan Playwright (21/21 skenario lulus) dan dikonfirmasi tidak ada error konsol browser di luar skenario negatif yang disengaja.*

---

# TAHAP 2: ChatBox Realtime (Customer <-> Mitra)

> Ditambahkan setelah tahap katalog selesai. Semua fitur di bawah telah diuji
> end-to-end dengan dua akun bersamaan (15/15 skenario chat + 6/6 regression).

## T2.1 Ringkasan

Fitur chat realtime antara Customer dan Mitra menggunakan Pusher Channels (cluster `ap1`), mencakup: daftar percakapan, ruang chat dengan pesan teks dan foto, badge belum dibaca, penanda terbaca, penyimpanan foto aman (WebP, storage privat, URL signed sementara), dan panel sisi Mitra (area mitra dibangun minimal untuk kebutuhan chat).

**Status akhir: selesai dan teruji.**

## T2.2 Daftar Perubahan

### Migrasi & model (baru)

| File | Penjelasan |
|---|---|
| `2026_12_02_102140_create_conversations_table.php` | Percakapan: `uuid` (pengenal publik tidak bisa ditebak), `customer_id` + `partner_id` (unique, satu pasangan = satu percakapan), `service_id` opsional (layanan asal), ringkasan pesan terakhir, dan `customer_unread`/`partner_unread` per pihak. Index pada `last_message_at` dan kombinasi partisipan. |
| `2026_12_02_102141_create_messages_table.php` | Pesan: `sender_id`, `type` (text/image), `body`, `image_path` (jalur relatif storage privat), `read_at`. Index pada `(conversation_id, created_at)` dan `(conversation_id, read_at)`. |
| `app/Models/Conversation.php` | UUID auto-generate saat creating, relasi customer/partner/service/messages, helper `hasParticipant()`, `channelName()`, `incrementUnreadFor()`, `resetUnreadFor()`, `unreadCountFor()`. |
| `app/Models/Message.php` | Relasi conversation/sender, helper `isRead()`, `isImage()`, `previewText()`. |
| `app/Models/User.php` (diubah) | Tambahan relasi `customerConversations()` dan `partnerConversations()`. |

### Policy, event, support (baru)

| File | Penjelasan |
|---|---|
| `app/Policies/ConversationPolicy.php` | `view` + `sendMessage`: hanya peserta. |
| `app/Policies/MessagePolicy.php` | `viewImage`: hanya peserta percakapan pesan. |
| `app/Events/MessageSent.php` | Broadcast ke `private-conversation.{uuid}`. Payload ringkas (<10KB, tanpa isi foto, hanya URL signed). `ShouldBroadcastNow` (tanpa queue worker di dev). |
| `app/Events/ConversationUpdated.php` | Broadcast ke `private-user.{id}` masing-masing peserta: pembaruan pratinjau pesan terakhir + jumlah belum dibaca. |
| `app/Support/PhoneMasker.php` | Menyamarkan nomor HP Indonesia (pola `+62/62/0 + 8xx`), sisakan 3 digit terakhir. Juga `contains()` untuk deteksi. |
| `routes/channels.php` (diubah) | Otorisasi `conversation.{uuid}` (peserta) dan `user.{id}` (pemilik). |

### Controller, resource, route (baru/diubah)

| File | Penjelasan |
|---|---|
| `app/Http/Controllers/ChatController.php` | `index` (daftar + pencarian nama), `start` (buka/mulai percakapan dengan mitra, idempoten), `show`, `messages` (pagination), `sendText` (sanitasi + mask nomor + rate limit 30/menit), `sendImage` (validasi finfo + konversi WebP + rate limit 10/menit), `markRead`, `unreadCount`, `image` (sajikan gambar via URL signed). |
| `app/Http/Controllers/BroadcastController.php` | Otorisasi `/api/broadcasting/auth` untuk Laravel Echo dengan Bearer token (pola API terpisah). |
| `app/Http/Resources/ConversationResource.php` | Transformer percakapan; field `other` = lawan bicara relatif penampil. |
| `app/Http/Resources/MessageResource.php` | Transformer pesan; `image_url` = URL signed sementara (10 menit). |
| `app/Http/Resources/ServiceResource.php` (diubah) | Tambahan `id` (dipakai tombol Chat Mitra). |
| `routes/api.php` (diubah) | 9 route baru di bawah `auth:sanctum` prefix `chat`, plus `/broadcasting/auth`. |

### Seeder (baru)

| File | Penjelasan |
|---|---|
| `database/seeders/ChatSeeder.php` | 4 percakapan dengan pesan realistis (negosiasi jadwal, titik lokasi), termasuk pesan foto yang digenerate lokal (GD, WebP, storage privat) melewati jalur yang sama dengan produksi. Beberapa unread untuk badge. Idempoten. |
| `DatabaseSeeder.php` (diubah) | Menambah `ChatSeeder` ke urutan. |

### Konfigurasi

| File | Penjelasan |
|---|---|
| `backend/.env` (diubah) | `APP_URL` diubah ke `http://localhost:8003` (port aktual dev), duplikat `BROADCAST_CONNECTION=log` dibersihkan (nilai efektif `pusher`). Kredensial Pusher yang sudah ada TIDAK diubah. |
| `config/broadcasting.php`, `routes/channels.php` | Digenerate via `php artisan install:broadcasting`. |
| `frontend/.env.local` | `VITE_BACKEND_URL` (proxy), `VITE_PUSHER_APP_KEY`, `VITE_PUSHER_APP_CLUSTER`. Secret TIDAK ada di frontend. |
| `frontend/vite.config.js` (diubah) | Proxy target dari `VITE_BACKEND_URL`. |

### Frontend (baru/diubah)

| File | Penjelasan |
|---|---|
| `src/lib/echo.js` (baru) | Laravel Echo global dengan custom authorizer (POST `/api/broadcasting/auth` dengan Bearer). |
| `src/features/chat/api.js` (baru) | Semua panggilan API chat (list, start, messages, sendText, sendImage dengan progress, markRead, unreadCount). |
| `src/features/chat/components/ChatAvatar.jsx` | Avatar + fallback inisial. |
| `src/features/chat/components/MessageBubble.jsx` | Bubble: Mitra kiri, Customer kanan, warna beda (mitra: canvas + border; customer: link/biru), avatar, waktu, status terkirim/terbaca/dibaca, tombol coba ulang. |
| `src/features/chat/components/ChatInput.jsx` | Input teks (Enter kirim, Shift+Enter baris baru) + lampiran foto (validasi tipe/ukuran, pratinjau, progres, batal). |
| `src/features/chat/components/ChatTopBar.jsx` | Identitas lawan bicara, tombol kembali, lencana verified, tautan layanan (sisi customer). |
| `src/features/chat/components/ConversationList.jsx` | Daftar percakapan + pencarian + badge unread + skeleton. |
| `src/features/chat/components/ChatRoom.jsx` | Inti ruang chat: subscribe Echo, dedup by id, optimistis + retry, pagination pesan lama tanpa lompatan, auto-scroll cerdas + tombol "ke terbaru", mark read, refresh saat subscribe sukses/reconnect (anti pesan hilang), pemisah tanggal, pengelompokan pesan, banner keamanan. |
| `src/features/chat/components/ChatScreen.jsx` | Layout: mobile satu layar, desktop dua panel. Dipakai Customer & Mitra. |
| `src/features/chat/components/Lightbox.jsx` | Pratinjau fullscreen dengan penanganan gagal muat. |
| `src/hooks/useChatUnread.js` (baru) | Badge total unread + realtime via channel user. |
| `src/customer/pages/ChatPage.jsx` (baru) | Route `/chat` (list + room). |
| `src/customer/CustomerLayout.jsx` (diubah) | Navigasi: Beranda, Katalog, Cari, Chat (badge), Profil; padding main dipindah ke halaman agar chat fullscreen. |
| `src/customer/pages/ServiceDetailPage.jsx` (diubah) | Tombol "Chat Mitra" (buka/mulai percakapan dari detail layanan). |
| `src/partner/PartnerLayout.jsx` (baru) | Area mitra: top/bottom nav + badge chat. |
| `src/partner/pages/{HomePage,ChatPage,ProfilPage,PlaceholderPage}.jsx` (baru) | Halaman mitra minimal (dashboard, chat, profil, placeholder pesanan). |
| `src/components/layout/BottomNav.jsx` (diubah) | Dukungan badge angka per item. |
| `src/App.jsx` (diubah) | Routing nested: `/chat/:uuid` (customer), `/partner/chat/:uuid` (mitra). |
| Dependensi baru | `motion` sudah ada; ditambah `laravel-echo` dan `pusher-js`; backend `pusher/pusher-php-server`. |

## T2.3 Cara Kerja Fitur

**Pesan teks**: kirim via REST (simpan DB, update ringkasan percakapan, broadcast). Penerima mendengarkan `private-conversation.{uuid}` event `MessageSent` (dedup by id). Pengirim tampil optimistis dengan status mengirim, lalu dikonfirmasi REST. Gagal kirim: status gagal + ketuk untuk ulang.

**Pesan foto**: frontend validasi tipe (JPG/PNG/WebP/GIF) & ukuran (2MB) dengan pratinjau + progres + batal. Backend memvalidasi isi file via `finfo` (bukan ekstensi), konversi ke WebP (GD, quality 82, max 1280px, EXIF otomatis dibuang GD, nama acak 40 karakter), simpan di `storage/app/private/chat-images/`. Disajikan via `GET /api/chat/messages/{id}/image` dengan URL signed 10 menit.

**Otorisasi**: policy (peserta saja), channel Pusher private via `/api/broadcasting/auth` (Sanctum Bearer), channel user + conversation divalidasi di `routes/channels.php`.

**Penanda terbaca**: saat ruang chat terbuka dan saat pesan baru masuk sementara ruang aktif, server `UPDATE read_at` semua pesan lawan yang belum dibaca + reset counter pihak pembaca.

**Badge & daftar realtime**: event `ConversationUpdated` ke `private-user.{id}` kedua peserta memperbarui badge nav dan urutan daftar percakapan tanpa reload.

## T2.4 Keputusan Desain

- **Keunikan percakapan**: unique `(customer_id, partner_id)`, konteks layanan hanya referensi. Dua orang yang sama selalu satu thread (seperti messenger umum), sederhana dan mencegah fragmentasi.
- **Penyajian gambar**: URL signed sementara (bukan blob fetch) karena tag `<img>` tidak bisa membawa Bearer header, dan broadcast event juga butuh URL yang bisa langsung dimuat. Kedaluwarsa 10 menit cukup untuk sesi lihat chat; halaman selalu meminta URL segar dari API.
- **Nomor telepon**: disamarkan otomatis (bukan ditolak) + banner keamanan di ruang chat. Koordinasi tetap bisa jalan, nomor pribadi terlindungi, transaksi tetap di aplikasi.
- **Bubble per peran**: Mitra selalu kiri, Customer selalu kanan di KEDUA sisi agar identitas konsisten; pembeda tambahan: warna + nama pengirim + avatar.
- **`ShouldBroadcastNow`**: broadcast langsung tanpa queue worker (dev tanpa worker). Catat: produksi sebaiknya pindah ke queue + worker.
- **Anti pesan hilang**: refresh pesan saat subscribe sukses dan saat reconnect (Pusher tidak buffer event sebelum subscribe).

## T2.5 Kontrak API & Event

| Method | Path | Auth | Kegunaan |
|---|---|---|---|
| GET | `/api/chat/conversations?q=` | Bearer | Daftar percakapan (terurut terbaru) |
| POST | `/api/chat/conversations` | Bearer | Mulai/buka percakapan `{partner_id, service_id?}` |
| GET | `/api/chat/conversations/{uuid}` | Bearer | Detail percakapan |
| GET | `/api/chat/conversations/{uuid}/messages?page=` | Bearer | Pesan (20/halaman) |
| POST | `/api/chat/conversations/{uuid}/messages` | Bearer | Kirim teks `{body}` |
| POST | `/api/chat/conversations/{uuid}/images` | Bearer | Kirim foto (multipart `image`) |
| POST | `/api/chat/conversations/{uuid}/read` | Bearer | Tandai terbaca |
| GET | `/api/chat/unread-count` | Bearer | Total belum dibaca |
| GET | `/api/chat/messages/{id}/image?expires&signature` | Signed | Gambar (10 menit) |
| POST | `/api/broadcasting/auth` | Bearer | Otorisasi channel Echo |

**Event Pusher**: `private-conversation.{uuid}`: `MessageSent` (id, sender_id, sender_name, type, body, image_url signed, created_at). `private-user.{id}`: `ConversationUpdated` (uuid, preview, unread_count, waktu).

## T2.6 Konfigurasi & Verifikasi Pusher

- Variabel: `PUSHER_APP_ID`, `PUSHER_APP_KEY`, `PUSHER_APP_SECRET`, `PUSHER_APP_CLUSTER` (backend, sudah ada sebelumnya, tidak diubah); `VITE_PUSHER_APP_KEY`, `VITE_PUSHER_APP_CLUSTER` (frontend, non-rahasia).
- Koneksi diverifikasi: trigger uji sukses, `GET /channels` via API Pusher OK, dan uji e2e realtime dua arah lulus.
- Ekstensi server: `gd` + WebP encode tersedia (dipakai konversi).
- Menjalankan: `php artisan serve --port=8003`, `npm run dev` (5174), seeder `php artisan db:seed --class=ChatSeeder`.

## T2.7 Data Dummy & Akun Uji

Percakapan: Budi-Slamet (2 unread), Budi-Hendra (foto AC), Ratna-Dewi (1 unread), Dimas-Agus. Akun: `customer@qiw.test` (Budi), `hendra@qiw.test` (Mitra, password `password`), `ratna@qiw.test` (non-peserta untuk uji penolakan).

## T2.8 Hasil Pengujian

| Skenario | Hasil |
|---|---|
| Pesan teks customer tampil optimistis | Lulus |
| Pesan teks diterima mitra REALTIME (tanpa reload) | Lulus |
| Balasan mitra diterima customer REALTIME | Lulus |
| Foto terkirim (progres) & tampil di kedua sisi | Lulus |
| Foto tersimpan WebP di storage privat, URL signed | Lulus (200, image/webp) |
| File non-gambar ditolak frontend & backend | Lulus |
| Bukan peserta ditolak (404) | Lulus |
| Badge belum dibaca tampil & hilang setelah dibaca | Lulus |
| Lightbox foto | Lulus |
| Desktop dua panel | Lulus |
| Regression katalog (login, beranda, katalog, detail, cari) | 6/6 lulus |
| Error console / HTTP tak terduga | Tidak ada |

## T2.9 Kepatuhan Instruksi Chat

- [x] Pusher memakai kredensial yang sudah ada di `.env`, cluster `ap1`, secret hanya backend, koneksi terverifikasi
- [x] Otorisasi private channel via Sanctum (endpoint broadcasting auth terlindungi)
- [x] Pesan teks realtime dua arah
- [x] Bubble: Mitra kiri, Customer kanan, warna beda, foto profil + fallback
- [x] Top bar lawan bicara benar di kedua sisi
- [x] Foto maks 2MB, AJAX, pratinjau + progres, validasi dua sisi (isi file via finfo)
- [x] Konversi WebP, nama acak, storage privat, EXIF hilang, dimensi dibatasi
- [x] Gambar hanya via URL signed (tidak bisa diakses publik/tanpa tanda tangan, 403)
- [x] Hanya peserta bisa membaca/mengirim/channel/melihat gambar
- [x] Daftar percakapan, badge, penanda terbaca, pagination pesan lama
- [x] Responsif (mobile fullscreen, desktop dua panel), state loading/kosong/error
- [x] Komponen chat global dipakai Customer & Mitra
- [x] Seeder idempoten dengan percakapan + teks + foto WebP lokal
- [x] Tidak ada error console/log/API (di luar 404/429 yang memang by design)
- [x] REPORT.md diperbarui tanpa menghapus tahap sebelumnya

## T2.10 Keterbatasan & Saran

- `ShouldBroadcastNow`: produksi sebaiknya pakai queue + worker agar broadcast tidak membebani request.
- Indikator mengetik / status online belum ada (opsional via client events Pusher).
- Asumsi area mitra: layout partner dibangun minimal (dashboard sederhana) karena tahap sebelumnya partner hanya shell; dashboard lengkap menyusul.
- Rate limiting memakai `RateLimiter::tooManyAttempts` manual di controller (sederhana); bisa dipindah ke middleware `throttle:` bila ingin konsisten deklaratif.
- Pesan video/dokumen sengaja tidak dibangun sesuai batasan instruksi.

---

*Laporan tahap chat ditulis 2 Desember 2026. Uji otomatis: 15/15 skenario chat + 6/6 regression katalog, tanpa error console di luar yang by design.*

---

# TAHAP 3: Register Mitra (Wizard Pendaftaran)

> Ditambahkan setelah tahap katalog dan chat. 22/22 skenario e2e lulus.

## T3.1 Ringkasan

Fitur pendaftaran Mitra berbentuk wizard 7 langkah: pilih tingkat dan jenis pekerjaan, buat akun, identitas (NIK + alamat KTP), domisili, data fisik dinamis, unggah berkas, dan kirim untuk ditinjau. Semua pendaftar - **termasuk Kategori Umum** - masuk antrean peninjauan admin. Tidak ada persetujuan otomatis.

**Status akhir: selesai dan teruji (22/22 lulus).**

## T3.2 Daftar Perubahan

### Migrasi & Model (baru)

| File | Penjelasan |
|---|---|
| `2026_12_03_134254_create_partner_registrations_table.php` | Tabel pendaftaran: NIK terenkripsi + hash keunikan, identitas, alamat KTP, domisili, jawaban fisik (JSON), langkah terakhir, status (draft/pending/approved/rejected), kolom peninjauan admin. Index pada `(status, submitted_at)`. |
| `2026_12_03_134255_create_registration_files_table.php` | Berkas pendaftaran: kind (ktp/selfie/proof_photo/proof_video/certificate), path storage privat, mime, ukuran, durasi video. |
| `2026_12_03_134256_create_physical_questions_table.php` | Pertanyaan data fisik dikelola sebagai data: `service_type_id`, `key`, `label`, `type` (number/select/multiselect/boolean/text), `options` (JSON), `unit`, `is_common`, `required`, `sort_order`. |
| `app/Models/PartnerRegistration.php` | Model dengan enkripsi NIK (`Crypt::encryptString`), hash NIK (`sha256(app.key+nik)`), helper `isApproved()`, `fileCountByKind()`, `decryptNik()`. |
| `app/Models/RegistrationFile.php` | Berkas dengan relasi ke PartnerRegistration. |
| `app/Models/PhysicalQuestion.php` | Pertanyaan data fisik, cast `options` ke array. |
| `app/Models/User.php` (diubah) | Tambahan relasi `customerConversations()` dan `partnerConversations()`. |
| `app/Models/ServiceType.php` (diubah) | Tambahan relasi `physicalQuestions()`. |

### Policy, Middleware, Controller (baru)

| File | Penjelasan |
|---|---|
| `app/Policies/PartnerRegistrationPolicy.php` | Hanya pemilik dan admin yang bisa view/update. |
| `app/Http/Middleware/CheckRole.php` | Middleware `role:partner` - membatasi endpoint berdasarkan role enum. |
| `app/Http/Controllers/NikController.php` | Cek NIK via backend: validasi format + rate limit per IP + cek keunikan + panggil layanan eksternal dengan timeout. Secret NIK tidak masuk log. |
| `app/Http/Controllers/RegionController.php` | Proxy data wilayah (wilayah.id) dengan cache 24 jam di backend. |
| `app/Http/Controllers/Partner/AuthPartnerController.php` | Registrasi akun Mitra: buat User + PartnerProfile (pending) + draft PartnerRegistration + token Sanctum. |
| `app/Http/Controllers/Partner/RegistrationController.php` | Wizard: `show`, `saveStep1-5`, `uploadFile` (validasi finfo + konversi WebP via GD + cek durasi video via ffprobe), `deleteFile`, `serveFile` (URL signed 10 menit), `submit`, `physicalQuestions`, `serviceTypes`. |
| `app/Http/Controllers/ChatController.php` (diubah) | `start()` kini mengecek status mitra: hanya `verified` yang bisa di-chat. |
| `bootstrap/app.php` (diubah) | Register alias middleware `role` → `CheckRole`. |

### Seeder (baru)

| File | Penjelasan |
|---|---|
| `database/seeders/PhysicalQuestionSeeder.php` | 5 pertanyaan umum + 4-6 pertanyaan khusus per 9 jenis pekerjaan = 84 pertanyaan total. |
| `database/seeders/PartnerSeeder.php` (diubah) | Komentar diperbarui menegaskan semua mitra dummy sudah `verified` (asumsi sudah lulus peninjauan admin), bukan auto-verified. |
| `database/seeders/DatabaseSeeder.php` (diubah) | Tambah `PhysicalQuestionSeeder`. |

### Routes (diubah)

| Endpoint | Keterangan |
|---|---|
| `POST /api/partner/register` | Publik: buat akun Mitra |
| `GET /api/nik/check?nik=` | Publik: cek format NIK via backend |
| `GET /api/regions/provinces` | Publik: daftar provinsi (di-cache) |
| `GET /api/regions/regencies/{code}` | Publik: kab/kota |
| `GET /api/regions/districts/{code}` | Publik: kecamatan |
| `GET /api/regions/villages/{code}` | Publik: kelurahan/desa |
| `GET /api/partner/service-types` | Publik: kategori + jenis pekerjaan |
| `GET /api/partner/registration/files/{id}/image` | Signed: sajikan berkas privat |
| `GET /api/partner/registration` | Bearer partner: ambil draft aktif |
| `POST /api/partner/registration/step{1-5}` | Bearer partner: simpan per langkah |
| `POST /api/partner/registration/files` | Bearer partner: unggah berkas |
| `DELETE /api/partner/registration/files/{id}` | Bearer partner: hapus berkas |
| `POST /api/partner/registration/submit` | Bearer partner: kirim untuk ditinjau |
| `GET /api/partner/registration/questions?service_type_id=` | Bearer partner: pertanyaan data fisik |

### Frontend (baru/diubah)

| File | Penjelasan |
|---|---|
| `src/features/register/api.js` | Semua panggilan API register (service-types, NIK, wilayah, wizard steps, berkas). |
| `src/features/register/components/StepIndicator.jsx` | Stepper 7 langkah dengan indikator maju/selesai. |
| `src/features/register/components/RegionSelect.jsx` | Dropdown wilayah bertingkat (provinsi > kab/kota > kecamatan > kel/desa) dengan cache sesi dan opsi cari. |
| `src/features/register/components/FileUploadSlot.jsx` | Slot unggah satu berkas: pratinjau, progres, batal, hapus, coba ulang, validasi tipe/ukuran frontend. |
| `src/features/register/steps/Step1ServiceType.jsx` | Pilih tingkat + jenis pekerjaan, ringkasan persyaratan. |
| `src/features/register/steps/Step2Account.jsx` | Buat akun (email + password), simpan token via AuthContext. |
| `src/features/register/steps/Step3Identity.jsx` | NIK (cek AJAX, isi otomatis tanggal lahir/jenis kelamin/wilayah via kode), identitas, alamat KTP. |
| `src/features/register/steps/Step4Domicile.jsx` | Domisili: checkbox "sama dengan KTP" mengunci dan menyalin. |
| `src/features/register/steps/Step5Physical.jsx` | Data fisik dinamis: render pertanyaan dari API (number, select, multiselect, boolean, text). |
| `src/features/register/steps/Step6Files.jsx` | Unggah berkas: checklist progres per jenis, slot per berkas, tombol lanjut aktif bila semua terpenuhi. |
| `src/features/register/steps/Step7Review.jsx` | Ringkasan, persetujuan privasi, kirim (cegah ganda). |
| `src/auth/RegisterPartner.jsx` | Wizard utama: state per langkah, animasi slide, resume draft. Langkah 1 disimpan lokal (pre-auth), dikirim server setelah akun dibuat di langkah 2. |
| `src/partner/pages/RegistrationStatusPage.jsx` | Halaman status: draft (lanjutkan), pending (menunggu, kalimat verifikasi), approved (dashboard), rejected (alasan). |
| `src/App.jsx` (diubah) | Tambah route `/daftar-mitra` + `/partner/status`; guard `PartnerApprovedGuard` mengarahkan mitra non-approved ke status page. |
| `src/auth/Login.jsx` (diubah) | Tambah link "Daftar sebagai Mitra". |

## T3.3 Cara Kerja Alur Wizard

1. **Langkah 1**: Data jenis pekerjaan diambil dari API publik dan disimpan lokal (user belum login).
2. **Langkah 2**: `POST /api/partner/register` membuat User + PartnerProfile (status pending) + PartnerRegistration (status draft) + token Sanctum. Frontend menyimpan token dan langsung mengirim step1 ke server.
3. **Langkah 3-7**: Semua disimpan ke server per langkah (draft) sehingga Mitra bisa menutup halaman, login ulang, dan melanjutkan dari `current_step` yang tersimpan.
4. **Submit**: Semua berkas divalidasi ulang di backend. Status berubah ke `pending`. Mitra diarahkan ke halaman status.
5. **Guard**: `PartnerApprovedGuard` di React memeriksa status registrasi via API saat Mitra login. Bila bukan `approved`, diarahkan ke `/partner/status`.

## T3.4 Integrasi NIK

- **Layanan**: `GET https://api.glianalabs.com/v1/tools/verify-nik?nik=` dipanggil melalui backend (bukan langsung dari browser).
- **Yang terisi otomatis**: tanggal lahir, jenis kelamin, provinsi + kabupaten/kota via kode wilayah (cocokkan berdasarkan kode `31.71`, bukan nama).
- **Yang diisi manual**: nama lengkap, tempat lahir, kecamatan, kelurahan/desa, alamat detail.
- **Layanan tidak tersedia**: tampil pesan, pengisian manual tetap bisa dilakukan. Peninjauan admin menjadi penentu identitas asli.
- **Enkripsi NIK**: `Crypt::encryptString()` di kolom `nik_encrypted`; `hash('sha256', app.key+nik)` di kolom `nik_hash` untuk cek keunikan tanpa expose NIK.
- **Tampilan**: NIK hanya ditampilkan 4 digit terakhir (`****XXXX`) di ringkasan dan halaman status.
- **Penegasan**: ini pemeriksaan struktur NIK, bukan verifikasi Dukcapil. Frase "terverifikasi" tidak dipakai.

## T3.5 Integrasi Wilayah

Data wilayah (wilayah.id) diambil melalui backend Laravel dengan **cache 24 jam** (`Cache::remember`). Alasan: (1) menghindari CORS, (2) hemat bandwidth ke layanan luar, (3) latensi lebih rendah. Dropdown bertingkat: memilih tingkat atas mengosongkan tingkat di bawahnya dan memuat data baru via AJAX. Komponen `RegionSelect` menyimpan cache tambahan di memori sesi browser (`const cache = {}`).

## T3.6 Data Fisik Dinamis

Pertanyaan dikelola dalam tabel `physical_questions` per `service_type_id`. Frontend memanggil `GET /api/partner/registration/questions?service_type_id=N` dan merender pertanyaan sesuai tipe (`number`, `select`, `multiselect`, `boolean`, `text`). Jawaban disimpan di kolom `physical_answers` (JSON) di tabel `partner_registrations`.

## T3.7 Validasi Berkas

| Jenis | Batas ukuran | Tipe yang diizinkan | Validasi durasi |
|---|---|---|---|
| KTP, selfie, foto bukti | 5 MB | JPG, PNG, WebP | - |
| Sertifikasi | 5 MB | JPG, PNG, WebP, PDF | - |
| Video bukti | 60 MB | MP4, WebM, MOV, AVI | Min. 15 detik via ffprobe |

Alasan batas: foto 5MB cukup untuk foto KTP dan selfie berkualitas tinggi; video 60MB per file cukup untuk video durasi 15-60 detik tanpa memerlukan kompresi di sisi pengguna. Frontend memvalidasi tipe dan ukuran; backend memvalidasi kembali via `finfo` (isi file, bukan ekstensi) sebagai penjaga akhir.

Berkas disimpan di `storage/app/private/registrations/{id}/{kind}/` dengan nama acak (40 karakter). Disajikan via URL signed 10 menit (hanya pemilik dan admin).

## T3.8 Kebijakan Verifikasi dan Kesiapan Admin

**Semua tingkat (termasuk Kategori Umum) masuk antrean peninjauan admin.** Tidak ada mekanisme persetujuan otomatis. Kode ChatController diperbarui untuk memastikan hanya mitra berstatus `verified` (disetujui admin) yang bisa dihubungi oleh customer.

Kolom siap untuk peninjauan admin: `submitted_at`, `reviewed_by`, `reviewed_at`, `rejection_reason`.

## T3.9 Keamanan & Privasi

- NIK dienkripsi di kolom `nik_encrypted` (Laravel `Crypt`), hash di `nik_hash`.
- NIK tidak masuk log (backend tidak mencatat nilai NIK).
- Berkas KTP, selfie, sertifikasi di storage privat; tidak bisa diakses langsung via URL.
- Mitra hanya bisa mengakses pendaftaran sendiri (policy).
- Rate limiting: pendaftaran akun (30/5 menit per IP), cek NIK (10/menit per IP), unggah berkas (20/menit per user).

## T3.10 Data Dummy & Akun Uji

Pertanyaan data fisik (84 pertanyaan) di-seed via `PhysicalQuestionSeeder`. Tidak ada akun Mitra baru yang di-seed karena alur register adalah fitur yang diuji; gunakan wizard di `/daftar-mitra`.

Akun dummy baru dapat dibuat dengan:
- `GET /daftar-mitra` - buat akun test
- NIK uji (struktur valid, belum dipakai): `1671111206900051` s/d `1671111206900090`

## T3.11 Hasil Pengujian (22/22)

| Skenario | Hasil |
|---|---|
| Link "Daftar sebagai Mitra" di halaman login | Lulus |
| Navigasi ke /daftar-mitra | Lulus |
| Langkah 1-6 wizard (Kuli Bangunan, Kategori Umum) | Lulus semua |
| NIK valid: tanggal lahir + jenis kelamin terisi otomatis | Lulus |
| NIK duplikat: pesan error tampil (tidak bocorkan data pemilik) | Lulus |
| NIK invalid (< 16 digit): validasi frontend | Lulus |
| Resume: login ulang melanjutkan draft | Lulus |
| Halaman status mitra tampil | Lulus |
| File bukan gambar: ditolak frontend | Lulus |
| Berkas tersimpan privat (URL signed) | Lulus |
| Katalog dummy mitra lama tetap muncul | Lulus |
| Mitra baru (draft) tidak muncul di katalog | Lulus |
| Desktop: wizard responsif | Lulus |
| Tidak ada error console | Lulus |

## T3.12 Keterbatasan & Saran

- **Panel admin** belum dibangun: antrean peninjauan, tombol setuju/tolak, dan pengiriman notifikasi ke mitra menyusul di tahap berikutnya.
- **Foto profil mitra** (dari selfie) baru dipasang ke `partner_profiles.photo_url` setelah admin menyetujui - mekanisme ini belum ada karena panel admin belum dibangun.
- **Verifikasi email** tidak ada di alur ini; email dianggap valid karena validasi NIK + berkas KTP sudah menjadi kontrol identitas utama.
- **Enkripsi NIK**: pakai enkripsi simetris Laravel (`AES-256-CBC`). Untuk produksi, pertimbangkan enkripsi asimetris atau KMS.
- **Durasi video** diverifikasi via `ffprobe` (ada di server). Bila ffprobe tidak ada di lingkungan lain, durasi tidak diverifikasi dan hanya mengandalkan metadata frontend.

---

*Laporan tahap register ditulis 3 Desember 2026. Uji otomatis: 22/22 skenario register, tanpa error console.*
