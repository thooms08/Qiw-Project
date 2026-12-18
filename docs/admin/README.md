# Panduan Admin

Admin mengelola operasi yang membutuhkan pemeriksaan dan keputusan, seperti verifikasi pendaftaran Mitra, pemantauan pesanan, refund, penarikan, dan pengaturan aplikasi. Admin masuk melalui halaman login biasa, lalu diarahkan ke `/admin`.

## Nama peran dan akses

- Nilai role di kode: `admin`.
- Prefix halaman: `/admin`.
- Backend memeriksa autentikasi dan role pada endpoint Admin. Lihat [hak akses](./hak-akses.md).

## Dokumen

| Dokumen | Isi |
|---|---|
| [Fitur](./fitur.md) | Ringkasan pekerjaan operasional yang tersedia untuk Admin. |
| [Halaman](./halaman.md) | Route frontend dan fungsi setiap halaman Admin. |
| [Alur](./alur.md) | Alur review dan serah-terima proses operasional. |
| [API](./api.md) | Kelompok endpoint yang digunakan area Admin. |
| [Hak akses](./hak-akses.md) | Batasan akses dan kepemilikan data. |
| [Data](./data.md) | Data, status bisnis, notifikasi, dan audit yang relevan. |

## Lihat juga

- [Autentikasi umum](../autentikasi.md).
- [API umum](../api.md).
- [Mitra](../partner/README.md) dan [Customer](../customer/README.md).

Diverifikasi terhadap commit: 8dbc80c
