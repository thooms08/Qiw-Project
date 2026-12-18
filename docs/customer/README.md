# Panduan Customer

Customer menggunakan QIW untuk menemukan layanan, melihat detail Mitra, membuat pesanan, berkomunikasi selama proses kerja, dan memberi ulasan setelah pesanan selesai. Sebagian halaman katalog dan detail layanan dapat diakses publik, sedangkan checkout dan area pesanan memerlukan login.

## Nama peran dan akses

- Nama di antarmuka: Customer.
- Nilai role di kode: `customer`.
- Prefix halaman utama: `/beranda`.
- Checkout berada di `/pesan/:slug` dan memerlukan autentikasi Customer.

## Dokumen

| Dokumen | Isi |
|---|---|
| [Pendaftaran Customer](./REGISTER.md) | Langkah membuat akun Customer. |
| [Fitur](./fitur.md) | Fitur katalog, pemesanan, pembayaran, chat, bukti, ulasan, dan profil. |
| [Halaman](./halaman.md) | Route frontend dan fungsi halaman Customer. |
| [Alur](./alur.md) | Alur memilih layanan sampai pesanan dan ulasan. |
| [API](./api.md) | Kelompok endpoint yang digunakan Customer. |
| [Hak akses](./hak-akses.md) | Batasan akses Customer dan kepemilikan data. |
| [Data](./data.md) | Model, tabel, status, dan notifikasi terkait Customer. |

## Lihat juga

- [Autentikasi umum](../autentikasi.md).
- [Mitra](../partner/README.md) dan [Admin](../admin/README.md).
- [Database](../database.md) untuk model data lintas peran.

Diverifikasi terhadap commit: 8dbc80c
