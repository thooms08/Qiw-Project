# INSTRUCTION-CONTINUE.md
# Status Pengembangan QIW — Perbaikan Besar (INSTRUCTURE.md)

Dokumen ini dibuat untuk merekam **secara tepat** apa yang sudah selesai, apa yang setengah jalan, dan apa yang belum dikerjakan sama sekali dari `INSTRUCTURE.md` (Perbaikan Besar QIW: Register, Identitas NIK, Login Google, Bug Kritis, Layanan Mitra, dan PWA).

**Branch aktif:** `global`
**Commit terakhir:** `7f88197` (Tahap 2 selesai)
**Uncommitted/unstaged:** Sebagian Tahap 3B-5.1 dan 5.2 sudah ada di working tree tapi belum di-commit.

---

## STATUS PER BUTIR

| Butir | Deskripsi | Status | Keterangan |
|---|---|---|---|
| **2.1** | DP macet: pengecekan langsung Xendit + rekonsiliasi terjadwal | **SELESAI** | Commit 98d8921 |
| **2.2** | Kamera: konversi WebP untuk fallback, reset input | **SELESAI** | Commit 98d8921 |
| **2.3** | Error ulasan: bug UNIQUE(service_id,user_id) | **SELESAI** | Commit 98d8921 — migrasi hapus constraint lama |
| **2.4** | Alasan penolakan Mitra tampil ke Customer | **SELESAI** | Commit 98d8921 |
| **2.5** | Hapus metode pembayaran dari katalog dan detail layanan | **SELESAI** | Commit 98d8921 |
| **2.6** | Profil Mitra hanya rating (hapus daftar ulasan) | **SELESAI** | Commit 98d8921 |
| **2.7** | Badge di atas ikon nav, jarak ringkasan saldo, ikon mata terpisah | **SELESAI** | Commit 98d8921 |
| **3.1** | Semua kolom wajib + validasi real-time register | **SELESAI** | Commit 7f88197 |
| **3.2** | Halaman register dirapikan (gaya login) | **SELESAI** | Commit 7f88197 |
| **3.3** | NIK: urai lokal (provinsi, kab/kota, kecamatan, tgl lahir, gender) | **SELESAI** | Commit 7f88197 |
| **3.4** | Pratinjau alamat KTP dan domisili | **SELESAI** | Commit 7f88197 |
| **3.5** | Titik koordinat di register Mitra (Step4Domicile) | **SELESAI** | Commit 7f88197 |
| **3.6** | Hapus kolom fisik (tinggi, berat, golongan darah, alergi kosmetik) | **SELESAI** | Commit 7f88197 |
| **3.7** | Foto min 3 semua tingkat, video 15-30 detik, tombol tambah | **SELESAI** | Commit 7f88197 |
| **3.8** | Informasi waktu tunggu verifikasi | **SELESAI** | Commit 7f88197 |
| **3.9** | Pendaftaran ditolak: edit dan ajukan kembali | **SELESAI** | Commit 7f88197 |
| **4** | Login Google Customer | **BELUM DIKERJAKAN** | — |
| **5.1** | Halaman Kelola Layanan (CRUD) Mitra | **SETENGAH JALAN** | Lihat detail di bawah |
| **5.2** | PWA (manifest, sw.js, pwa.js) | **SETENGAH JALAN** | Lihat detail di bawah |

---

## DETAIL BUTIR YANG SETENGAH JALAN

### 5.1 Halaman Kelola Layanan Mitra — SETENGAH JALAN

**Yang sudah ada di working tree (belum di-commit):**

| File | Status |
|---|---|
| `backend/app/Http/Controllers/Partner/PartnerServiceController.php` | Dibuat, belum di-commit |
| `frontend/src/partner/pages/ServicesPage.jsx` | Dibuat, belum di-commit |
| `frontend/src/features/partner/api.js` | Diperbarui (tambah fungsi CRUD), belum di-commit |
| `frontend/src/App.jsx` | Diperbarui (tambah route `/partner/layanan`), belum di-commit |
| `frontend/src/partner/PartnerLayout.jsx` | Diperbarui (tambah nav Layanan + ikon), belum di-commit |
| `backend/routes/api.php` | Diperbarui (7 route CRUD layanan), belum di-commit |

**Yang belum ada sama sekali:**
- Form upload/hapus foto layanan di `ServicesPage.jsx` belum diintegrasikan ke UI (backend controller sudah ada endpoint `uploadPhoto` dan `deletePhoto`, tapi UI halaman belum punya bagian foto)
- Batas 10 layanan dengan tombol "Lihat semua" sudah ada di `ServicesPage.jsx`
- Validasi jenis layanan sesuai tingkat risiko Mitra sudah ada di backend
- **Belum ada `service_type_id` di form tambah layanan** — `ServicesPage.jsx` saat ini mengambil `service_type.id` dari layanan pertama yang dimiliki sebagai workaround sementara. Seharusnya ada dropdown pilih jenis layanan yang sesuai tingkat Mitra.
- Belum ada seeder layanan baru (hanya layanan dari `ServiceSeeder` yang ada)
- Build + test + commit belum dilakukan untuk file-file ini

### 5.2 PWA — SETENGAH JALAN

**Yang sudah ada di working tree (belum di-commit):**

| File | Status |
|---|---|
| `frontend/public/manifest.json` | Dibuat, belum di-commit |

**Yang belum ada sama sekali:**
- `frontend/public/sw.js` — service worker belum dibuat
- `frontend/public/pwa.js` — pendaftaran service worker belum dibuat
- Ikon PWA (192px, 512px, versi maskable) belum ada di `frontend/public/icons/`
- `manifest.json` belum ditautkan di `index.html` / `vite.config.js`
- Strategi cache (network-first untuk navigasi, cache-first untuk aset berhash) belum diimplementasi
- Halaman offline cadangan belum dibuat
- Tombol "Pasang Aplikasi" belum ada di UI

---

## DETAIL BUTIR YANG BELUM DIKERJAKAN

### 4. Login dan Register Google (Khusus Customer) — BELUM SAMA SEKALI

Yang dibutuhkan sesuai instruksi:

**Backend:**
- Install paket Laravel Socialite atau implementasi OAuth manual
- Route callback: `GET /api/auth/google/redirect` dan `GET /api/auth/google/callback`
- Logika akun: email Google terverifikasi saja, hubungkan ke akun Customer jika email sudah ada, tolak jika email terdaftar sebagai Mitra/Admin
- Buat Customer baru dengan nama+foto dari Google, username unik otomatis
- Kode sekali pakai (satu arah: backend → frontend) berumur pendek untuk tukar token Sanctum, tanpa token panjang di URL
- Proteksi dengan parameter `state` CSRF
- Kolom baru di `users`: `google_id`, `google_email`, `has_password` (nullable untuk akun tanpa password)
- Migrasi kolom baru
- Endpoint `PATCH /api/profile/set-password` untuk akun Google yang ingin tambah password (tanpa minta password lama)
- Variabel `.env`: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`

**Frontend:**
- Tombol "Lanjutkan dengan Google" di halaman login (`Login.jsx`) dan register Customer (`RegisterCustomer.jsx`)
- Handler redirect ke `GET /api/auth/google/redirect`
- Halaman/komponen penerima kode sekali pakai dari URL setelah callback
- Setelah login Google berhasil, arahkan ke `/profil` dengan peringatan "Lengkapi alamat sebelum memesan"

**Dokumentasi:**
- File `API.md` belum dibuat sama sekali (wajib oleh instruksi — isi: Google OAuth, NIK, riset API wilayah)

---

## KONDISI TEKNIS SAAT INI

### Git
- Branch: `global`
- Uncommitted changes: 4 file dimodifikasi + 3 file baru (lihat atas)
- Semua test backend 39/39 lulus pada commit terakhir
- Build frontend terakhir bersih (Tahap 2)

### Yang harus dilakukan sebelum melanjutkan
1. **Commit working tree** (Tahap 3B parsial — CRUD Layanan + manifest PWA)
2. **Selesaikan 5.1**: perbaiki form tambah layanan (dropdown service_type_id), integrasi upload foto
3. **Selesaikan 5.2**: buat `sw.js`, `pwa.js`, ikon, tautkan di HTML
4. **Kerjakan butir 4**: Login Google
5. **Buat `API.md`** (wajib per instruksi)
6. **Buat/perbarui `REPORT.md`** dengan bagian hasil akhir per butir
7. **Build + test + commit + push** ke `origin/global` (atau branch yang diminta)

---

## URUTAN PENGERJAAN YANG DISARANKAN

```
1. Commit working tree sekarang (agar tidak hilang)
2. Selesaikan 5.1 — CRUD Layanan (tambah dropdown service_type, upload foto)
3. Selesaikan 5.2 — PWA (sw.js, pwa.js, ikon, link di HTML)
4. Kerjakan butir 4 — Google OAuth
5. Buat API.md
6. Perbarui REPORT.md
7. Build + test + commit + push
```

---

## CATATAN TEKNIS PENTING UNTUK MELANJUTKAN

### Butir 5.1 — CRUD Layanan (yang belum selesai)
`ServicesPage.jsx` saat ini mengambil `service_type.id` dari layanan pertama yang dimiliki Mitra sebagai workaround. Yang harus diperbaiki:
- Tambah field `service_type_id` ke form `ServiceForm` di `ServicesPage.jsx`
- Panggil endpoint `GET /partner/service-types` untuk isi dropdown jenis layanan (endpoint sudah ada di `api.php`)
- Filter dropdown agar hanya menampilkan jenis yang sesuai `service_category_risk` Mitra (dari profil)
- Saat ini `createPartnerServiceRequest` mengirim `service_type_id` dari layanan pertama (tidak benar untuk Mitra baru tanpa layanan)

### Butir 5.2 — PWA
`manifest.json` sudah benar secara konten. Yang dibutuhkan:
- Ikon: minimal 4 file PNG di `frontend/public/icons/` (192, 512, maskable-192, maskable-512)
- `sw.js`: cache aset berhash (cache-first), navigasi HTML (network-first), halaman offline cadangan; jangan cache API, auth, payment, berkas privat
- `pwa.js`: daftarkan `sw.js`, tangani update versi (prompt reload), tangkap `beforeinstallprompt`
- Di `index.html` (atau `vite.config.js` via plugin): tambah `<link rel="manifest">`, `<meta name="theme-color">`, apple touch icon
- Pastikan tidak aktif di `localhost` (cukup check `window.location.protocol === 'https:'` atau `hostname === 'localhost'`)

### Butir 4 — Google OAuth
Penting:
- Gunakan paket `laravel/socialite` + `socialiteproviders/google`
- Callback URL yang didaftarkan di Google Console harus `https://rugulose-unguiltily-rosendo.ngrok-free.dev/api/auth/google/callback`
- Jika domain ngrok berubah, perbarui `.env` + Google Console
- Jangan taruh token Sanctum di URL — gunakan kode sekali pakai (UUID, umur 5 menit, simpan di cache/DB)
- Kolom tambahan di `users`: `google_id VARCHAR(60) nullable unique`, `has_password BOOLEAN default true`

---

*Dokumen ini dibuat 14 Desember 2026. Hanya untuk melanjutkan sesi development.*
