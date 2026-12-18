# Panduan Admin

Admin mengelola operasi yang membutuhkan pemeriksaan dan keputusan, seperti verifikasi pendaftaran Mitra, pemantauan pesanan, refund, penarikan, dan pengaturan aplikasi. Admin masuk melalui halaman login biasa, lalu diarahkan ke `/admin`.

## Nama peran dan akses

- Nilai role di kode: `admin`.
- Prefix halaman: `/admin`.
- Backend memeriksa autentikasi dan role pada endpoint Admin. Lihat [hak akses](./ACCESS-CONTROL.md).

## Dokumen

| Dokumen | Isi |
|---|---|
| [Fitur](./FEATURES.md) | Ringkasan pekerjaan operasional yang tersedia untuk Admin. |
| [Halaman](./PAGES.md) | Route frontend dan fungsi setiap halaman Admin. |
| [Alur](./FLOW.md) | Alur review dan serah-terima proses operasional. |
| [API](./API.md) | Kelompok endpoint yang digunakan area Admin. |
| [Hak akses](./ACCESS-CONTROL.md) | Batasan akses dan kepemilikan data. |
| [Data](./DATA.md) | Data, status bisnis, notifikasi, dan audit yang relevan. |

## Lihat juga

- [Autentikasi umum](../AUTHENTICATION.md).
- [API umum](../API.md).
- [Mitra](../partner/README.md) dan [Customer](../customer/README.md).

Diverifikasi terhadap commit: 8dbc80c
