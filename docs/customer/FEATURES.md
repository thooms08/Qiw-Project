# Fitur Customer

Customer dapat menjelajahi katalog secara publik, tetapi perlu login untuk checkout, melihat pesanan sendiri, chat, dan mengelola profil. Fitur di bawah mengikuti halaman frontend dan route API yang tersedia.

## Katalog dan pencarian

| Fitur | Fungsi dan batasan | Halaman atau kode |
|---|---|---|
| Beranda dan rekomendasi | Menampilkan layanan dari katalog. | `/beranda`, `frontend/src/customer/pages/HomePage.jsx` |
| Katalog | Menjelajahi layanan yang dipublikasikan, membuka detail layanan. | `/beranda/katalog`, `CatalogPage.jsx` |
| Pencarian | Menemukan layanan melalui halaman pencarian. | `/beranda/cari`, `SearchPage.jsx` |
| Detail layanan | Melihat tarif, durasi, profil Mitra, media, dan ulasan. Halaman detail layanan juga tersedia untuk pengunjung melalui `/layanan/:slug`. | `/beranda/katalog/:slug`, `/layanan/:slug`, `ServiceDetailPage.jsx` |

## Pesanan dan pembayaran

- Membuat pesanan untuk layanan, memilih metode tunai atau pembayaran DP melalui Xendit, dan menentukan jadwal/lokasi sesuai data yang diminta form.
- Memantau status pesanan dan membuka rincian berdasarkan kode order.
- Membatalkan pesanan hanya dalam status yang masih dapat dibatalkan.
- Mengonfirmasi kehadiran Mitra dan memberi keputusan atas permintaan tambahan durasi/biaya.
- Mengunggah bukti pekerjaan saat pesanan berlangsung. Penyelesaian membutuhkan sedikitnya tiga foto Customer dan konfirmasi Mitra.

Implementasi alur pesanan berada di `frontend/src/features/orders/` dan `backend/app/Http/Controllers/OrderController.php`, `PartnerOrderController.php`, serta `OrderStateService.php`.

## Komunikasi, ulasan, dan akun

- Membuka percakapan dan mengirim pesan teks/gambar kepada Mitra terkait.
- Melihat daftar ulasan yang pernah dibuat dan ulasan yang masih dapat diberikan.
- Mengubah atau menghapus ulasan milik sendiri sesuai aturan backend.
- Mengelola profil, alamat, lokasi, username, password, dan foto melalui halaman profil.
- Menerima notifikasi dalam aplikasi.

## Lihat juga

- [Halaman Customer](./PAGES.md) untuk peta route.
- [Alur Customer](./FLOW.md) untuk urutan pemesanan.
- [Hak akses](./ACCESS-CONTROL.md) dan [API](./API.md).

Diverifikasi terhadap commit: 8dbc80c
