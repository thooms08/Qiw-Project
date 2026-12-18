# Fitur Admin

Panel Admin menyediakan alat operasional untuk meninjau pendaftaran, mengelola akun, memantau transaksi, dan mengubah pengaturan. Seluruh menu Admin berada di `/admin` dan backend membatasi endpoint ke role `admin`.

## Operasi

| Area | Kemampuan |
|---|---|
| Dashboard | Melihat ringkasan operasional dan antrean refund/penarikan. Indikator antrean diperbarui berkala dan saat menerima notifikasi realtime. |
| Verifikasi Mitra | Melihat pendaftaran dan berkas, menyetujui atau menolak dengan alasan. |
| Bukti tambahan | Meninjau, menyetujui, atau menolak bukti/sertifikat tambahan Mitra. |
| Perubahan alamat | Memeriksa alamat domisili yang diajukan dan menyetujui atau menolaknya. |
| Pengguna | Mencari dan melihat detail Customer/Mitra, menangguhkan akun, atau mengaktifkannya kembali. |
| Pemantauan order | Melihat daftar, detail, pembayaran, status, dan bukti order. Route Admin yang tersedia bersifat baca. |
| Refund | Melihat permintaan, menandai refund selesai setelah proses dana dilakukan, atau menolak permintaan dengan catatan. |
| Penarikan | Meninjau, menyetujui, menolak, dan mencatat penyelesaian penarikan Mitra. |
| Pengaturan | Mengubah nilai konfigurasi operasional yang disediakan aplikasi. |
| Jejak audit | Membaca log tindakan Admin dan detail target. |

Alur pembayaran ke Mitra yang didokumentasikan untuk produksi adalah transfer manual oleh Admin di Xendit, lalu penyelesaian dicatat di aplikasi. Lihat `DEPLOY-PRODUCTION.md`.

## Lihat juga

- [Halaman Admin](./PAGES.md).
- [Alur Admin](./FLOW.md).
- [API Admin](./API.md) dan [hak akses](./ACCESS-CONTROL.md).

Diverifikasi terhadap commit: 8dbc80c
