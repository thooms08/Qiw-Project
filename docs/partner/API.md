# API Mitra

Endpoint berikut didefinisikan di `backend/routes/api.php`. Endpoint operasional memakai `auth:sanctum` dan `role:partner`; beberapa data pendaftaran dapat dibaca secara publik untuk kebutuhan formulir.

## Pendaftaran

| Method | Path | Akses | Fungsi |
|---|---|---|---|
| `POST` | `/api/partner/register` | Publik | Membuat akun/pengajuan pendaftaran Mitra. |
| `GET` | `/api/partner/service-types` | Publik | Pilihan jenis layanan. |
| `GET` | `/api/nik/check` | Publik | Memeriksa ketersediaan NIK melalui backend. |
| `GET` | `/api/regions/*` | Publik | Data wilayah. |
| `GET` | `/api/partner/registration/files/{fileId}` | URL signed | Menyajikan berkas pendaftaran privat. |
| `GET`, `POST`, `PATCH`, `DELETE` | `/api/partner/registration/*` | Login dan role Mitra | Membaca status, menyimpan wizard, mengunggah/menghapus berkas, dan mengirim pendaftaran. |
| `GET` | `/api/partner/registration/questions` | Login dan role Mitra | Pertanyaan fisik untuk jenis pekerjaan. |

## Layanan dan alamat

| Method | Path | Fungsi |
|---|---|---|
| `GET`, `POST` | `/api/partner/my-services` | Daftar dan membuat layanan. |
| `GET`, `PATCH`, `DELETE` | `/api/partner/my-services/{id}` | Membaca, mengubah, atau menghapus layanan milik Mitra. |
| `GET` | `/api/partner/my-services/types` | Jenis layanan yang dapat dipilih. |
| `POST`, `DELETE` | `/api/partner/my-services/{id}/photos` | Mengelola foto layanan. |
| `PATCH` | `/api/partner/services/{serviceId}/toggle` | Mengaktifkan atau menonaktifkan layanan. |
| `GET`, `POST` | `/api/partner/address-changes` | Melihat atau mengajukan perubahan alamat. |
| `POST` | `/api/partner/address-changes/{id}/cancel` | Membatalkan pengajuan yang masih pending. |

## Pesanan, keuangan, dan ulasan

Semua endpoint pada tabel ini memerlukan role Mitra.

| Method | Path | Fungsi |
|---|---|---|
| `GET` | `/api/partner/dashboard` | Ringkasan dashboard. |
| `GET` | `/api/partner/orders`, `/api/partner/orders/{code}` | Daftar dan detail pesanan Mitra. |
| `POST` | `/api/partner/orders/{code}/accept`, `/reject` | Menerima atau menolak order. |
| `POST` | `/api/partner/orders/{code}/start-work`, `/arrive` | Memperbarui perjalanan dan status mulai kerja. |
| `POST` | `/api/partner/orders/{code}/duration-change` | Meminta tambahan durasi/biaya. |
| `POST` | `/api/partner/orders/{code}/confirm-complete` | Mengonfirmasi penyelesaian. |
| `POST` | `/api/partner/orders/{code}/cancel`, `/open-chat`, `/claim-absent` | Aksi terkait order sesuai status. |
| `POST` | `/api/partner/orders/{code}/proofs/partner` | Mengunggah foto konfirmasi Mitra. |
| `GET` | `/api/partner/ledger/*` | Ringkasan dan riwayat transaksi saldo. |
| `GET`, `POST`, `PATCH`, `DELETE` | `/api/partner/bank-accounts/*` | Mengelola rekening dan rekening default. |
| `GET`, `POST` | `/api/partner/withdrawals` | Melihat atau mengajukan penarikan. |
| `GET` | `/api/partner/withdrawals/summary` | Ringkasan penarikan. |
| `GET` | `/api/partner/reviews`, `/api/partner/reviews/summary` | Daftar dan ringkasan ulasan. |
| `POST` | `/api/partner/reviews/{reviewId}/reply` | Membuat balasan ulasan. |
| `PATCH`, `DELETE` | `/api/partner/review-replies/{id}` | Mengubah atau menghapus balasan milik Mitra. |

## Lihat juga

- [API umum](../API.md).
- [Hak akses Mitra](./ACCESS-CONTROL.md).
- [API Customer](../customer/API.md) untuk endpoint Customer dalam siklus order.

Diverifikasi terhadap commit: 8dbc80c
