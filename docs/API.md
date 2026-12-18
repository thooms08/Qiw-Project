# API

API Laravel berada di `backend/routes/api.php` dan secara default tersedia di prefix `/api`. Endpoint mengembalikan JSON kecuali route file privat atau callback yang memiliki format khusus.

## Kelompok endpoint

| Prefix atau path | Akses umum | Tanggung jawab |
|---|---|---|
| `/api/auth/*` | Login/register dan OAuth publik; `me`/logout memerlukan `auth:sanctum`. | Autentikasi dan identitas pengguna. |
| `/api/profile/*` | `auth:sanctum`. | Profil, alamat, lokasi, username, password, foto, dan bukti tambahan. |
| `/api/regions/*`, `/api/nik/check`, `/api/partner/service-types` | Publik. | Data wilayah dan kebutuhan formulir pendaftaran Mitra. |
| `/api/partner/register` | Pendaftaran publik; route wizard berikutnya memakai role Mitra. | Pembuatan akun dan pengisian pendaftaran Mitra. |
| `/api/home`, `/api/catalog`, `/api/services/*`, `/api/terms` | Publik. | Beranda, katalog, detail layanan, ulasan publik, dan syarat ketentuan. |
| `/api/chat/*` | `auth:sanctum`, kemudian policy peserta percakapan. | Percakapan, pesan teks/gambar, status baca, dan unread count. |
| `/api/orders/*`, `/api/customer/reviews/*`, `/api/reviews/*` | Autentikasi; data order dibatasi pemilik dan aksi masing-masing. | Checkout, pengelolaan pesanan Customer, bukti, dan ulasan. |
| `/api/partner/*` | `auth:sanctum` dan `role:partner`. | Layanan, pendaftaran, pesanan, saldo, rekening, penarikan, ulasan, dan perubahan alamat Mitra. |
| `/api/admin/*` | `auth:sanctum` dan `role:admin`; beberapa aksi juga memeriksa Gate. | Operasi Admin, review, pemantauan, pengaturan, dan audit. |
| `/api/notifications/*` | `auth:sanctum`. | Daftar notifikasi dan penandaan sudah dibaca. |
| `/api/xendit/webhook/*` | Callback server tanpa `auth:sanctum`; validasi callback dilakukan aplikasi. | Callback invoice/refund. Sebuah route disbursement juga terdaftar pada `routes/api.php`, namun alur produksi yang didokumentasikan menggunakan proses penarikan manual oleh Admin. |

## Mekanisme akses

- `auth:sanctum` mengautentikasi request pengguna.
- Middleware `role` membatasi endpoint ke role yang sesuai.
- Policy memeriksa kepemilikan order, partisipasi percakapan, file pesan, dan pendaftaran.
- Berkas privat disajikan melalui route bertanda tangan; beberapa route juga membutuhkan autentikasi dan policy.
- Private channel realtime diotorisasi untuk peserta percakapan atau pemilik channel pengguna.

## Dokumentasi endpoint per peran

- [API Customer](./customer/API.md) mencakup katalog, checkout, pesanan, chat, dan ulasan.
- [API Mitra](./partner/API.md) mencakup pendaftaran, layanan, pesanan, saldo, dan ulasan.
- [API Admin](./admin/API.md) mencakup verifikasi, pengguna, order, refund, penarikan, dan audit.

## Lihat juga

- [Autentikasi](./AUTHENTICATION.md) untuk alur token dan role.
- [Arsitektur](./ARCHITECTURE.md) untuk aliran request.
- [Infrastruktur](./INFRASTRUCTURE.md) untuk URL API dan callback produksi.

Diverifikasi terhadap commit: 8dbc80c
