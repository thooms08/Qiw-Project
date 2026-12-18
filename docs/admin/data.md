# Data Admin

Admin membaca atau mengubah data operasional yang berasal dari seluruh peran. Perubahan keputusan disimpan pada record bisnis terkait, sedangkan tindakan Admin juga dapat menghasilkan catatan audit.

## Data yang dikelola

| Area | Model atau tabel | Operasi Admin |
|---|---|---|
| Verifikasi Mitra | `PartnerRegistration`, `RegistrationFile`, `PartnerProfile` | Membaca identitas dan dokumen, menyimpan status, reviewer, waktu review, dan alasan penolakan. |
| Bukti tambahan | `AdditionalProof` | Memeriksa file dan menyimpan status review, reviewer, serta alasan penolakan. |
| Perubahan alamat | `PartnerAddressChangeRequest` | Membaca snapshot lama/usulan dan menyimpan keputusan. Alamat baru menjadi aktif setelah disetujui. |
| Akun | `User` | Memeriksa akun dan mencatat penangguhan atau pengaktifan kembali. |
| Pesanan dan pembayaran | `Order`, `Payment`, `OrderStatusHistory`, `OrderProof` | Membaca status, histori, pembayaran, lokasi, dan bukti tanpa mengubah status melalui panel pemantauan order. |
| Refund | `Refund` | Mencatat hasil proses manual atau menolak permintaan. |
| Penarikan | `Withdrawal`, `PartnerBankAccount`, `PartnerLedger` | Meninjau snapshot rekening, menyimpan review/penolakan dan referensi penyelesaian. |
| Pengaturan | `AppSetting` | Mengubah nilai operasional yang dikonsumsi aplikasi. |
| Audit | `AdminAuditLog` | Membaca pelaku, aksi, target, alasan, nilai lama/baru, metadata, dan IP yang dicatat. |
| Notifikasi | `UserNotification` | Dashboard dan menu antrean memakai notifikasi untuk memperbarui indikator pekerjaan. |

## Pengawasan dan keterbatasan

- Ledger saldo merupakan catatan transaksi; saldo dihitung dari penjumlahan entri, bukan field saldo yang dapat diedit langsung.
- Untuk transfer penarikan, Admin menjalankan transfer manual di Xendit kemudian mencatat hasilnya di QIW.
- Endpoint webhook disbursement juga terdaftar dalam route API, tetapi panduan operasional produksi menyatakan alur saat ini adalah manual. Status penggunaan endpoint tersebut perlu dikonfirmasi sebelum diaktifkan dalam konfigurasi Xendit.
- Audit log menggunakan constraint yang mencegah penghapusan Admin yang tercatat dan tidak menyediakan endpoint edit/hapus di panel.

## Lihat juga

- [Database](../database.md) untuk relasi dan constraint.
- [Alur Admin](./alur.md).
- [API Admin](./api.md).

Diverifikasi terhadap commit: 8dbc80c
