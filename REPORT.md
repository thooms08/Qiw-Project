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
