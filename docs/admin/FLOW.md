# Alur Admin

Admin menangani proses yang membutuhkan verifikasi atau pencatatan operasional. Keputusan pendaftaran, refund, penarikan, dan perubahan alamat disimpan bersama data pelaku untuk mendukung audit.

## Review Mitra dan bukti

```mermaid
flowchart TD
    A[Antrean pendaftaran atau bukti] --> B[Admin membuka detail dan berkas]
    B --> C{Keputusan}
    C -->|Setujui| D[Status disetujui dan Mitra menerima notifikasi]
    C -->|Tolak| E[Catat alasan penolakan]
    E --> F[Mitra melihat alasan dan memperbaiki pengajuan]
```

## Refund dan penarikan

```mermaid
flowchart TD
    A[Permintaan refund atau penarikan masuk] --> B[Admin meninjau detail]
    B --> C{Keputusan}
    C -->|Tolak| D[Catat alasan dan status penolakan]
    C -->|Setujui penarikan| E[Admin melakukan transfer manual melalui Xendit]
    E --> F[Admin mencatat transaksi selesai]
    C -->|Refund manual| G[Admin memproses pengembalian dana di kanal terkait]
    G --> H[Admin menandai refund selesai]
```

Proses transfer/refund manual terjadi di luar pemrosesan otomatis aplikasi. Admin perlu memverifikasi referensi transaksi sebelum menandai selesai. Untuk penarikan, endpoint Admin memisahkan persetujuan dari pencatatan penyelesaian.

## Perubahan alamat dan akun

- Pengajuan perubahan alamat dibuat oleh Mitra. Admin memeriksa snapshot alamat lama dan usulan alamat baru, lalu menyetujui atau menolak.
- Admin dapat menangguhkan akun atau mengaktifkannya kembali. Perubahan ini memengaruhi akses pengguna terhadap aplikasi.
- Pemantauan order adalah baca-saja; aksi perubahan order dilakukan melalui alur Customer/Mitra, bukan panel order Admin.

## Lihat juga

- [Fitur Admin](./FEATURES.md).
- [API Admin](./API.md) dan [data Admin](./DATA.md).
- [Alur Mitra](../partner/FLOW.md) dan [alur Customer](../customer/FLOW.md).

Diverifikasi terhadap commit: 8dbc80c
