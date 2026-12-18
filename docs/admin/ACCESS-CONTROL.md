# Hak akses Admin

Admin dapat mengakses panel internal setelah login dan memiliki seluruh izin granular yang saat ini didefinisikan aplikasi. Pembatasan route menggabungkan autentikasi Sanctum, middleware role, Gate, dan otorisasi resource pada controller/policy.

## Aksi dan batasan

| Aksi | Hak Admin | Batasan atau sumber aturan |
|---|---|---|
| Membuka dashboard | Diizinkan. | `auth:sanctum`, `role:admin`. |
| Meninjau pendaftaran dan bukti Mitra | Diizinkan. | Gate `admin.registrations.*` dan `admin.proofs.*`. |
| Memutuskan perubahan alamat | Diizinkan. | Gate `admin.address_changes.*` dan `PartnerAddressChangePolicy`. |
| Mengelola akun | Diizinkan untuk suspend/unsuspend. | Gate `admin.users.*`; perubahan dicatat dalam audit. |
| Memantau order dan bukti | Diizinkan baca. | Gate `admin.orders.view`; endpoint order Admin tidak menyediakan aksi perubahan status. |
| Mengelola refund | Diizinkan. | Gate `admin.refunds.manage`; tindakan pencatatan/penolakan melalui endpoint Admin. |
| Mengelola pengaturan | Diizinkan. | Gate `admin.settings.manage`. |
| Membaca jejak audit | Diizinkan baca. | Gate `admin.audit.view`; log dirancang tidak dapat diedit atau dihapus. |
| Meninjau penarikan | Diizinkan menyetujui, menolak, atau mencatat selesai. | Gate `admin.withdrawals.manage`; transfer manual tetap membutuhkan tindakan di luar aplikasi. |
| Mengakses sebagai Customer/Mitra | Tidak otomatis diberikan. | Endpoint peran lain tetap memakai middleware/aturan masing-masing. |

Semua izin `AdminPermissions::ALL` saat ini diberikan ke satu role `admin`. Struktur Gate sudah granular, tetapi belum ada pemisahan jenis akun Admin.

## Sumber aturan

- `backend/app/Http/Middleware/CheckRole.php`
- `backend/app/Support/AdminPermissions.php`
- `backend/app/Providers/AppServiceProvider.php`
- `backend/app/Policies/PartnerAddressChangePolicy.php`
- `backend/routes/api.php`

## Lihat juga

- [Autentikasi umum](../AUTHENTICATION.md).
- [API Admin](./API.md).
- [Data Admin](./DATA.md).

Diverifikasi terhadap commit: 8dbc80c
