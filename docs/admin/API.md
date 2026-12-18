# API Admin

Endpoint panel Admin berasal dari `backend/routes/api.php`. Prefix `/api/admin` menggunakan `auth:sanctum` dan `role:admin`; beberapa operasi juga mengotorisasi Gate yang didefinisikan di `AdminPermissions`.

## Endpoint Admin

| Method | Path | Fungsi |
|---|---|---|
| `GET` | `/api/admin/dashboard` | Ringkasan dashboard dan jumlah antrean. |
| `GET` | `/api/admin/registrations`, `/api/admin/registrations/{id}` | Daftar dan detail pendaftaran Mitra. |
| `GET` | `/api/admin/registrations/{id}/files/{fileId}` | Menyajikan berkas pendaftaran untuk review. |
| `POST` | `/api/admin/registrations/{id}/approve`, `/reject` | Menyetujui atau menolak pendaftaran. |
| `GET` | `/api/admin/proofs`, `/api/admin/proofs/{id}` | Daftar dan detail bukti tambahan. |
| `GET` | `/api/admin/proofs/{id}/file` | Menyajikan file bukti tambahan. |
| `POST` | `/api/admin/proofs/{id}/approve`, `/reject` | Menyetujui atau menolak bukti. |
| `GET` | `/api/admin/address-changes`, `/api/admin/address-changes/{id}` | Daftar dan detail perubahan alamat. |
| `POST` | `/api/admin/address-changes/{id}/approve`, `/reject` | Memutuskan pengajuan alamat. |
| `GET` | `/api/admin/users`, `/api/admin/users/{id}` | Daftar dan detail pengguna. |
| `POST` | `/api/admin/users/{id}/suspend`, `/unsuspend` | Menangguhkan atau mengaktifkan kembali akun. |
| `GET` | `/api/admin/orders`, `/api/admin/orders/{id}` | Pemantauan order dan detail. |
| `GET` | `/api/admin/orders/{id}/proofs/{proofId}` | Menyajikan bukti order untuk pemeriksaan. |
| `GET` | `/api/admin/refunds`, `/api/admin/refunds/{id}` | Daftar dan detail refund. |
| `POST` | `/api/admin/refunds/{id}/mark-done`, `/reject` | Mencatat penyelesaian refund atau penolakan. |
| `GET` | `/api/admin/settings` | Membaca pengaturan operasional. |
| `PATCH` | `/api/admin/settings/{key}` | Mengubah pengaturan. |
| `GET` | `/api/admin/audit-logs`, `/api/admin/audit-logs/{id}` | Membaca jejak audit. |
| `GET` | `/api/admin/withdrawals` | Daftar penarikan. |
| `POST` | `/api/admin/withdrawals/{id}/approve`, `/complete`, `/reject` | Menyetujui, menyelesaikan, atau menolak penarikan. |

## Gate

`backend/app/Support/AdminPermissions.php` mendefinisikan izin granular untuk review pendaftaran/bukti/alamat, pengguna, order, refund, pengaturan, audit, dan penarikan. Saat ini semua izin tersebut diberikan kepada satu role Admin; belum ada role Admin terpisah di enum.

## Lihat juga

- [API umum](../API.md) untuk endpoint publik dan lintas peran.
- [Hak akses Admin](./ACCESS-CONTROL.md).
- [Data Admin](./DATA.md) untuk sumber data operasional.

Diverifikasi terhadap commit: 8dbc80c
