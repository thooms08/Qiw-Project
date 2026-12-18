# API Customer

Endpoint berikut berasal dari `backend/routes/api.php`. Request yang memerlukan login memakai Sanctum; controller/policy membatasi data pesanan, percakapan, dan ulasan ke pemilik atau peserta terkait.

## Katalog publik

| Method | Path | Akses | Fungsi |
|---|---|---|---|
| `GET` | `/api/home` | Publik | Data beranda katalog. |
| `GET` | `/api/catalog` | Publik | Daftar layanan dan filter katalog. |
| `GET` | `/api/services/{slug}` | Publik | Detail layanan. |
| `GET` | `/api/services/{slug}/reviews` | Publik | Ulasan layanan. |
| `GET` | `/api/terms` | Publik | Syarat dan ketentuan aktif. |

## Pesanan Customer

Semua endpoint dalam tabel ini memerlukan `auth:sanctum`. Identitas pemilik dan status order menentukan aksi yang diizinkan.

| Method | Path | Fungsi |
|---|---|---|
| `GET` | `/api/orders/quote` | Menghitung estimasi sebelum membuat order. |
| `POST` | `/api/orders` | Membuat order. |
| `GET` | `/api/orders` | Daftar order pengguna. |
| `GET` | `/api/orders/{code}` | Detail order. |
| `POST` | `/api/orders/{code}/cancel` | Membatalkan order jika status mengizinkan. |
| `POST` | `/api/orders/{code}/customer-at-location` | Mengonfirmasi Customer berada di lokasi. |
| `POST` | `/api/orders/{code}/duration-change/respond` | Merespons permintaan perubahan durasi/biaya. |
| `POST` | `/api/orders/{code}/verify-payment` | Memeriksa status pembayaran. |
| `POST` | `/api/orders/{code}/continue-payment` | Melanjutkan pembayaran yang tersedia. |
| `POST` | `/api/orders/{code}/switch-to-dp` | Mengubah metode pembayaran ke DP jika aturan mengizinkan. |
| `POST` | `/api/orders/{code}/proofs/customer` | Mengunggah foto bukti pekerjaan Customer. |
| `GET` / `POST` | `/api/orders/{code}/review` | Membaca atau membuat ulasan order. |
| `PATCH` / `DELETE` | `/api/reviews/{id}` | Mengubah atau menghapus ulasan milik Customer. |
| `GET` | `/api/customer/reviews` | Daftar ulasan Customer. |
| `GET` | `/api/customer/reviews/pending` | Daftar order yang menunggu ulasan. |

## Chat, profil, dan notifikasi

| Method | Path | Akses | Fungsi |
|---|---|---|---|
| `GET`, `POST` | `/api/chat/conversations` | Login; akses percakapan dibatasi peserta | Daftar atau mulai percakapan. |
| `GET` | `/api/chat/conversations/{uuid}` | Peserta percakapan | Detail percakapan. |
| `GET`, `POST` | `/api/chat/conversations/{uuid}/messages` | Peserta percakapan | Daftar atau kirim pesan teks. |
| `POST` | `/api/chat/conversations/{uuid}/images` | Peserta percakapan | Kirim gambar. |
| `POST` | `/api/chat/conversations/{uuid}/read` | Peserta percakapan | Tandai pesan terbaca. |
| `GET` | `/api/chat/unread-count` | Login | Jumlah pesan belum dibaca. |
| `GET`, `PATCH`, `POST`, `DELETE` | `/api/profile/*` | Login | Profil, alamat, lokasi, password, foto, bukti, dan username. |
| `GET`, `POST` | `/api/notifications/*` | Login | Daftar dan tandai notifikasi terbaca. |

Detail route profil bersama tersedia di `backend/routes/api.php`; jenis method mengikuti subpath. Foto profil, file bukti, dan gambar chat disajikan melalui route bertanda tangan.

## Lihat juga

- [API umum](../API.md) untuk mekanisme middleware.
- [Hak akses Customer](./ACCESS-CONTROL.md) untuk aturan kepemilikan.
- [API Mitra](../partner/API.md) untuk sisi lain proses order dan chat.

Diverifikasi terhadap commit: 8dbc80c
