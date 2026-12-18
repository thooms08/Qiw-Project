# Halaman Customer

Route Customer didaftarkan pada `frontend/src/App.jsx`. Route area `/beranda` dilindungi `RequireAuth` dengan role Customer, sedangkan detail layanan dan syarat ketentuan memiliki route publik.

## Peta route

| Route | Komponen halaman | Fungsi |
|---|---|---|
| `/beranda` | `customer/pages/HomePage.jsx` | Beranda dan rekomendasi layanan. |
| `/beranda/katalog` | `customer/pages/CatalogPage.jsx` | Daftar katalog layanan. |
| `/beranda/katalog/:slug` | `customer/pages/ServiceDetailPage.jsx` | Detail layanan di dalam layout Customer. |
| `/beranda/cari` | `customer/pages/SearchPage.jsx` | Pencarian layanan. |
| `/beranda/chat` | `customer/pages/ChatPage.jsx` | Daftar percakapan. |
| `/beranda/chat/:uuid` | `features/chat/components/ChatScreen` | Isi percakapan yang dipilih. |
| `/beranda/pesanan` | `features/orders/pages/CustomerOrdersPage.jsx` | Daftar pesanan Customer. |
| `/beranda/pesanan/:code` | `features/orders/pages/CustomerOrderDetailPage.jsx` | Rincian dan aksi pesanan. |
| `/beranda/ulasan` | `features/orders/pages/CustomerReviewsPage.jsx` | Ulasan dan permintaan ulasan Customer. |
| `/beranda/profil` | `features/profile/pages/CustomerProfilePage.jsx` | Profil dan data akun Customer. |
| `/pesan/:slug` | `features/orders/pages/OrderCheckoutPage.jsx` | Checkout, memerlukan autentikasi Customer. |
| `/layanan/:slug` | `customer/pages/ServiceDetailPage.jsx` | Detail layanan publik yang dapat dibagikan. |
| `/syarat-ketentuan` | `features/orders/pages/TermsPage.jsx` | Syarat dan ketentuan publik. |

## Navigasi

`customer/CustomerLayout.jsx` menyediakan navigasi Beranda, Katalog, Chat, Pesanan, Ulasan, dan Profil. Halaman Cari tidak menjadi item navigasi tetap; pencarian dapat dibuka dari halaman lain.

Jika pengguna belum login, `RequireAuth` mengarahkannya ke `/login`. Pengguna dari role lain diarahkan kembali ke area sesuai rolenya.

## Lihat juga

- [Fitur Customer](./FEATURES.md) untuk fungsi tiap area.
- [Alur Customer](./FLOW.md) untuk urutan interaksi.
- [Frontend umum](../FRONTEND.md) untuk konfigurasi routing dan API.

Diverifikasi terhadap commit: 8dbc80c
