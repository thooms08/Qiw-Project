# Halaman Admin

Route panel Admin didaftarkan dalam `frontend/src/App.jsx`. Seluruh area `/admin` memakai `RequireAuth` dengan `requiredRole="admin"` dan layout navigasi khusus.

## Peta route

| Route | Komponen halaman | Fungsi |
|---|---|---|
| `/admin` | `features/admin/pages/AdminDashboardPage.jsx` | Ringkasan dan antrean operasional. |
| `/admin/verifikasi-mitra` | `AdminRegistrationsPage.jsx` | Daftar pendaftaran Mitra. |
| `/admin/verifikasi-mitra/:id` | `AdminRegistrationDetailPage.jsx` | Detail pendaftaran dan keputusan. |
| `/admin/bukti-tambahan` | `AdminProofsPage.jsx` | Review bukti tambahan. |
| `/admin/ubah-alamat` | `AdminAddressChangesPage.jsx` | Review pengajuan perubahan alamat. |
| `/admin/pengguna` | `AdminUsersPage.jsx` | Pencarian, detail, suspend, dan aktivasi ulang akun. |
| `/admin/order` | `AdminOrdersPage.jsx` | Pemantauan daftar dan detail order. |
| `/admin/refund` | `AdminRefundsPage.jsx` | Review dan pencatatan refund manual. |
| `/admin/pengaturan` | `AdminSettingsPage.jsx` | Pengaturan operasional. |
| `/admin/audit` | `AdminAuditPage.jsx` | Jejak audit tindakan Admin. |
| `/admin/penarikan` | `AdminWithdrawalsPage.jsx` | Review dan pemantauan penarikan. |

`features/admin/AdminLayout.jsx` membangun navigasi desktop dan mobile. Angka antrean refund dan penarikan berasal dari ringkasan dashboard; layout memperbaruinya berkala dan merespons notifikasi Admin.

## Lihat juga

- [Fitur Admin](./FEATURES.md).
- [Alur Admin](./FLOW.md).
- [Frontend umum](../FRONTEND.md) untuk route dan guard.

Diverifikasi terhadap commit: 8dbc80c
