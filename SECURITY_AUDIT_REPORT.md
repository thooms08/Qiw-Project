# Laporan Audit Keamanan

**Tanggal:** 17 Desember 2026  
**Jenis audit:** Audit awal statis dan read-only; dilanjutkan dengan perbaikan yang dipilih pengguna.  
**Cakupan:** Working tree saat audit, termasuk perubahan lokal yang belum di-commit.

## Ringkasan temuan

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🟠 HIGH | `backend/app/Http/Controllers/AuthController.php`; `backend/app/Http/Controllers/GoogleAuthController.php`; `backend/app/Http/Controllers/ProfilePasswordController.php` | 143–152; 98–110; 25–28, 53–82 | Pengambilalihan akun melalui pendaftaran email yang belum diverifikasi lalu penautan login Google | 9/10 |
| 2 | 🟠 HIGH | `backend/app/Http/Resources/ServiceResource.php`; `backend/app/Http/Controllers/ServiceDetailController.php`; `backend/app/Http/Controllers/Admin/AdminRegistrationController.php` | 64–66; 71–80; 299–339 | API publik membocorkan alamat domisili dan koordinat presisi Mitra | 9/10 |
| 3 | 🟠 HIGH | `backend/app/Http/Controllers/WithdrawalController.php`; `backend/config/xendit.php` | 226–230, 276–295; 14–18 | Webhook penarikan dapat menerima token kosong jika secret callback tidak dikonfigurasi | 9/10 |
| 4 | 🟡 MEDIUM | `backend/bootstrap/app.php`; `backend/app/Http/Controllers/OrderController.php`; `DEPLOY-PRODUCTION.md` | 17–19; 291–305; 78–82 | Kepercayaan terhadap forwarded headers dapat memengaruhi host URL callback pembayaran | 7/10 |

**Tidak ditemukan temuan Critical.** Severity temuan webhook mengasumsikan token callback kosong pada runtime; nilai konfigurasi aktual tidak diperiksa.

**Status tindak lanjut:** Temuan 1–3 telah diperbaiki secara terarah dan diuji setelah pengguna memilihnya. Temuan 4 masih memerlukan validasi konfigurasi reverse proxy/runtime.

## Temuan terkonfirmasi

### 1. Pengambilalihan akun lewat pendaftaran email dan penautan Google

- **Severity:** High
- **Confidence:** 9/10
- **Bukti:** `AuthController` membuat akun pelanggan dan menandai email terverifikasi tanpa membuktikan kepemilikan email. `GoogleAuthController` menautkan akun Google ke akun lokal yang cocok berdasarkan email terverifikasi tanpa autentikasi ulang atas kredensial lokal. Password yang dibuat saat pendaftaran tetap aktif.
- **Dampak:** Pihak yang lebih dulu mendaftarkan alamat email orang lain dapat mempertahankan akses ke akun tersebut, termasuk setelah pemilik email masuk dengan Google.
- **Rekomendasi:**
  1. Jangan tandai email terverifikasi sebelum proses verifikasi kepemilikan selesai.
  2. Jangan tautkan Google ke akun lokal yang sudah memiliki kredensial tanpa autentikasi ulang pemilik akun lokal.
  3. Sediakan proses klaim/pemulihan yang aman, cabut sesi lama, dan minta pemilik akun menetapkan kredensial baru.
- **Status mitigasi:** Pendaftaran Customer tidak lagi menandai email sebagai terverifikasi. Login Google tidak lagi menautkan akun yang sudah memiliki password hanya berdasarkan kecocokan email; pengguna menerima pesan agar masuk dengan metode yang sudah tertaut. Tes regresi mencakup penolakan tautan otomatis dan keberhasilan login lokal.

### 2. Alamat dan koordinat domisili Mitra tersedia melalui API publik

- **Severity:** High
- **Confidence:** 9/10
- **Bukti:** Resource layanan publik mengembalikan koordinat profil Mitra, sementara endpoint detail layanan menyertakan alamat profil. Alamat dan koordinat tersebut berasal dari data pendaftaran Mitra.
- **Dampak:** Pengunjung anonim dapat mengumpulkan alamat atau lokasi rumah Mitra yang memiliki layanan terbit.
- **Rekomendasi:**
  1. Hilangkan alamat lengkap dan koordinat presisi dari respons publik.
  2. Pisahkan domisili pribadi dari lokasi layanan yang memang boleh dipublikasikan.
  3. Jika pencarian jarak diperlukan, lakukan perhitungan di server dan tampilkan area umum atau jarak perkiraan.
- **Status mitigasi:** Resource publik tidak lagi mengirim latitude/longitude profil, dan endpoint detail tidak lagi mengirim properti alamat Mitra. Perhitungan jarak server-side dan nama kota tetap tersedia. Tes regresi memeriksa respons detail publik.

## Temuan yang memerlukan validasi konfigurasi/runtime

### 3. Webhook penarikan tidak menolak konfigurasi token callback kosong

- **Severity:** High jika token tidak diatur
- **Confidence:** 9/10 untuk perilaku kode; konfigurasi runtime belum diverifikasi
- **Bukti:** Endpoint webhook membandingkan header token dengan `xendit.callback_token`, yang default-nya string kosong. Perbandingan kosong dengan header yang tidak ada dapat lolos. Payload webhook kemudian dapat mengubah status penarikan dan, pada jalur gagal, memulihkan saldo melalui ledger.
- **Dampak potensial:** Jika secret callback kosong, pihak tanpa autentikasi dapat memalsukan status webhook untuk penarikan yang diketahui.
- **Rekomendasi:**
  1. Tolak semua callback jika secret tidak dikonfigurasi; jangan izinkan token kosong cocok.
  2. Validasi secret wajib pada startup/deployment dan pantau konfigurasi yang hilang.
  3. Batasi transisi webhook berdasarkan status yang memang dapat diterima dan catat audit transisinya.
- **Status mitigasi:** Webhook kini menolak callback bila secret belum dikonfigurasi atau header token tidak ada, sebelum melakukan perbandingan waktu-konstan. Tes regresi memastikan callback tanpa secret tidak dapat mengubah status penarikan maupun saldo.

### 4. Forwarded headers berpotensi memengaruhi URL callback invoice

- **Severity:** Medium
- **Confidence:** 7/10; bergantung pada konfigurasi reverse proxy dan ingress
- **Bukti:** Aplikasi mempercayai semua proxy. URL callback invoice dibentuk dari route pada permintaan. Jika origin dapat diakses langsung atau proxy meneruskan header forwarded dari klien tanpa menimpanya, host callback berpotensi berasal dari input yang tidak tepercaya.
- **Dampak potensial:** Callback pembayaran dapat diarahkan ke host yang tidak semestinya; konsekuensi bergantung pada perilaku proxy dan penyedia callback.
- **Rekomendasi:**
  1. Percayai hanya alamat proxy yang dikelola dan diketahui.
  2. Pastikan reverse proxy menimpa forwarded headers dari klien.
  3. Bentuk callback URL dari konfigurasi origin tetap atau allowlist, bukan host permintaan.
  4. Verifikasi aturan jaringan agar origin aplikasi tidak dapat diakses melewati proxy tepercaya.

## Batasan audit

- Audit awal bersifat statis. Setelah perbaikan terpilih, suite backend dijalankan: 88 tes dan 501 assertion lulus. Build produksi frontend juga berhasil.
- Pemeriksaan Pint lulus. ESLint pada `GoogleCallback.jsx` masih melaporkan pola `setState` dalam effect yang sudah ada; perubahan mitigasi tidak mengubah effect tersebut.
- Credential dan file `.env` tidak dibaca, sehingga konfigurasi runtime seperti token callback belum diverifikasi.
- Pemeriksaan advisory dependency tidak dilakukan karena akan memerlukan akses layanan eksternal.
- `.gitignore` yang ditandai pengguna ditinjau dan tidak menghasilkan temuan.
- Audit tidak membaca setiap baris dari seluruh codebase secara independen; prioritas diberikan pada jalur autentikasi, data publik, pembayaran, dan webhook.

