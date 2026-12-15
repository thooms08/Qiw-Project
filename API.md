# API.md: Catatan Integrasi dan Riset API Pihak Ketiga QIW

Dokumen ini merangkum integrasi pihak ketiga yang dipakai QIW: Google OAuth, pengecekan NIK, data wilayah, dan layanan lain yang menyentuh fitur Perbaikan Besar. Diperbarui 15 Desember 2026.

---

## 1. Login dan Daftar dengan Google (khusus Customer)

### Pendekatan

QIW memakai alur **Authorization Code** Google OAuth 2.0 yang ditulis langsung dengan HTTP client Laravel (tanpa paket Socialite), sehingga tidak ada dependensi baru. Kode ada di `backend/app/Http/Controllers/GoogleAuthController.php`.

Scope yang diminta: `openid email profile`. Profil diambil dari endpoint `https://openidconnect.googleapis.com/v1/userinfo` memakai access token, bukan dari mem-parse JWT sendiri.

### Alur

```
Frontend                 Backend (API)                    Google
   |  klik tombol Google      |                              |
   |------------------------->| GET /api/auth/google/redirect|
   |                          | buat state, simpan di cache  |
   |<-------------------------| 302 ke Google (state)        |
   |----------------------------------------------------->  | pilih akun
   |<-----------------------------------------------------  | 302 ke callback (code, state)
   |                          | GET /api/auth/google/callback|
   |                          | cek state (sekali pakai)     |
   |                          | tukar code, ambil profil     |
   |                          | cari/buat Customer           |
   |<-------------------------| 302 ke /auth/google/callback?code=<kode sekali pakai>
   | POST /api/auth/google/exchange { code }                  |
   |------------------------->| tukar kode dengan token      |
   |<-------------------------| { user, token, is_new, needs_location }
```

### Aturan akun

| Situasi | Hasil |
|---|---|
| Email Google belum terverifikasi | Ditolak (`unverified_email`) |
| `google_id` sudah terhubung ke akun | Masuk ke akun itu |
| Email sudah terdaftar sebagai **Customer** | Akun dihubungkan (`google_id` diisi), tidak dibuat ganda |
| Email sudah terdaftar sebagai **Mitra atau Admin** | Ditolak (`role_not_allowed`), tidak ada penautan |
| Email baru | Customer baru: nama dari Google, foto profil diimpor (opsional), username unik otomatis, `has_password = false` |
| Akun ditangguhkan | Ditolak (`suspended`) |

### Keamanan

- Parameter `state` acak 40 karakter disimpan di cache 10 menit dan **dihapus saat dipakai** (tidak bisa dipakai ulang).
- Token Sanctum **tidak pernah** ada di URL. Backend hanya mengirim **kode sekali pakai** (UUID, umur 5 menit) lewat URL. Kode ditukar lewat `POST` lalu dihapus dari cache. Halaman callback juga menghapus kode dari riwayat browser dengan `history.replaceState`.
- Endpoint `exchange` dibatasi 20 permintaan per menit.
- Akun Google tanpa password diberi password acak panjang. Pengguna dapat membuat password sendiri lewat `PATCH /api/profile/set-password` tanpa password lama. Setelah itu akun bisa masuk lewat Google maupun email dan password.

### Endpoint

| Method | Path | Keterangan |
|---|---|---|
| GET | `/api/auth/google/redirect` | Mulai alur, mengalihkan ke Google |
| GET | `/api/auth/google/callback` | Dipanggil Google, lalu mengalihkan ke frontend |
| POST | `/api/auth/google/exchange` | Body `{ "code": "..." }`, balasan `{ user, token, is_new, needs_location }` |
| PATCH | `/api/profile/set-password` | Auth, body `password` + `password_confirmation`, hanya jika `has_password = false` |

Kode galat yang dikirim ke frontend lewat `?error=`: `cancelled`, `invalid_state`, `unverified_email`, `role_not_allowed`, `suspended`, `not_configured`, `failed`.

### Kolom baru di `users`

`google_id` (varchar 60, nullable, unik), `google_email` (varchar 150, nullable), `has_password` (boolean, default true). Migrasi: `2026_12_15_100000_add_google_columns_to_users_table.php`.

### Konfigurasi

`backend/.env`:

```dotenv
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:8000/api/auth/google/callback
FRONTEND_URL=http://localhost:5173
```

Langkah di Google Cloud Console:

1. Buka **APIs & Services > OAuth consent screen**, isi nama aplikasi, email dukungan, dan scope `email`, `profile`, `openid`.
2. Buka **Credentials > Create credentials > OAuth client ID**, tipe **Web application**.
3. Di **Authorized redirect URIs**, tambahkan URI yang **persis sama** dengan `GOOGLE_REDIRECT_URI`. Contoh:
   - Lokal: `http://localhost:8000/api/auth/google/callback`
   - Ngrok: `https://<subdomain>.ngrok-free.dev/api/auth/google/callback`
   - Produksi: `https://api.qiw.biz.id/api/auth/google/callback`
4. Salin Client ID dan Client Secret ke `.env`, lalu jalankan `php artisan config:clear`.

Bila domain ngrok berubah, perbarui `GOOGLE_REDIRECT_URI` dan daftar ulang URI di Google Console. Selama consent screen berstatus "Testing", hanya akun yang didaftarkan sebagai test user yang bisa masuk.

Tombol Google tidak akan berfungsi sampai `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET` diisi. Tanpa itu, pengguna diarahkan kembali dengan pesan "belum diaktifkan".

### Pengujian

`backend/tests/Feature/GoogleAuthTest.php` (9 tes) memakai `Http::fake` sehingga tidak memanggil Google sungguhan. Mencakup: akun baru, kode sekali pakai tidak bisa dipakai ulang, penautan Customer lama, penolakan Mitra, email belum terverifikasi, state palsu, state dipakai ulang, set password, dan konfigurasi kosong.

---

## 2. Pengecekan NIK

Kode: `backend/app/Http/Controllers/NikController.php`, endpoint `GET /api/nik/check?nik=<16 digit>`.

### Yang bisa dan tidak bisa diurai dari NIK

NIK 16 digit memuat: kode provinsi (2), kabupaten/kota (2), kecamatan (2), tanggal lahir (6, tanggal ditambah 40 untuk perempuan), dan nomor urut (4).

Nama, tempat lahir, kelurahan, dan alamat **tidak ada di dalam NIK**. Tidak ada API publik gratis yang sah untuk mengambil data tersebut dari NIK (data kependudukan Dukcapil hanya terbuka untuk lembaga resmi berizin). Karena itu:

- Penguraian dilakukan **lokal di server**, NIK tidak dikirim ke pihak ketiga.
- Hasil di antarmuka hanya berbunyi "format NIK valid", **bukan** "terverifikasi".
- Nama dan alamat KTP diisi manual, lalu dicocokkan **Admin** dengan foto KTP.
- Keunikan NIK dicek lewat hash (`nik_hash`) tanpa membuka isi NIK.
- Pembatasan: 10 permintaan per menit per IP.

Layanan eksternal pemeriksa NIK hanya dipakai sebagai tambahan opsional. Bila gagal atau lambat, alur tetap berjalan dengan penguraian lokal.

---

## 3. Data Wilayah (provinsi sampai kelurahan)

Kode: `backend/app/Http/Controllers/RegionController.php`.

| Sumber | Catatan |
|---|---|
| `https://wilayah.id/api` | Dipakai saat ini. Gratis, tanpa API key, format kode `34.71` (titik sebagai pemisah) |

Alasan memakai proxy backend:

- Hasil di-cache 24 jam, jadi hemat permintaan ke layanan luar dan cepat.
- Bebas masalah CORS di browser.
- Bila sumber berganti, hanya satu berkas yang diubah.

Endpoint internal:

| Path | Keterangan |
|---|---|
| `GET /api/regions/provinces` | Daftar provinsi |
| `GET /api/regions/regencies/{kodeProvinsi}` | Kabupaten/kota |
| `GET /api/regions/districts/{kodeKabupaten}` | Kecamatan |
| `GET /api/regions/villages/{kodeKecamatan}` | Kelurahan/desa |

Alternatif yang sudah dipertimbangkan: repositori data wilayah statis (diunduh sekali lalu disimpan lokal) bila layanan luar sering tidak tersedia. Saat ini cache 24 jam sudah memadai.

---

## 4. Pembayaran Xendit

Dirinci di `XENDIT.md` dan `DEPLOY-PRODUCTION.md`. Ringkasnya: invoice dibuat per pesanan dengan `callback_url` per invoice, webhook diverifikasi dengan `XENDIT_CALLBACK_TOKEN`, dan rekonsiliasi terjadwal menutup kasus webhook yang terlewat.

---

## 5. PWA (bukan API, tetapi menyangkut cache)

Service worker `frontend/public/sw.js` sengaja **tidak pernah** menyimpan cache untuk `/api`, `/storage`, `/broadcasting`, dan semua request non-GET, sehingga data akun, pembayaran, dan berkas privat tidak tersimpan di perangkat. Hanya aset berhash di `/assets/`, halaman navigasi, ikon, dan halaman offline yang di-cache. Pendaftaran hanya aktif di HTTPS dan dimatikan di `localhost`.
