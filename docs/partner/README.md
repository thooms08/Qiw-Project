# Panduan Mitra

Mitra menawarkan layanan dan menangani pesanan Customer melalui QIW. Setelah mendaftar, Mitra perlu mengirim informasi dan berkas untuk ditinjau Admin sebelum dapat memakai area operasional.

## Nama peran dan akses

- Nama di antarmuka: Mitra.
- Nilai role di kode: `partner`.
- Prefix halaman: `/partner`.
- Endpoint operasional memakai autentikasi dan middleware `role:partner`; status pendaftaran juga diperiksa sebelum area dashboard dibuka.

## Dokumen

| Dokumen | Isi |
|---|---|
| [Pendaftaran Mitra](./REGISTER.md) | Langkah mendaftar dan mengirim pengajuan untuk ditinjau. |
| [Fitur](./fitur.md) | Fitur pendaftaran, layanan, pesanan, saldo, ulasan, dan profil. |
| [Halaman](./halaman.md) | Route frontend dan fungsi halaman Mitra. |
| [Alur](./alur.md) | Alur verifikasi, menangani pesanan, dan pembayaran. |
| [API](./api.md) | Kelompok endpoint yang digunakan Mitra. |
| [Hak akses](./hak-akses.md) | Batasan akses Mitra dan kepemilikan data. |
| [Data](./data.md) | Model, tabel, status, dan notifikasi terkait Mitra. |

## Lihat juga

- [Autentikasi umum](../autentikasi.md).
- [Customer](../customer/README.md) dan [Admin](../admin/README.md).
- [Database](../database.md) untuk model data lintas peran.

Diverifikasi terhadap commit: 8dbc80c
