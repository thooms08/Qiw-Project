# Halaman Mitra

Route Mitra berada di `frontend/src/App.jsx`. Route area `/partner` memerlukan autentikasi role Mitra dan pemeriksaan status pendaftaran sebelum membuka dashboard operasional.

## Peta route

| Route | Komponen halaman | Fungsi |
|---|---|---|
| `/daftar-mitra` | `auth/RegisterPartner.jsx` | Formulir pendaftaran Mitra. |
| `/partner/status` | `partner/pages/RegistrationStatusPage.jsx` | Melihat status pendaftaran dan tindak lanjut. |
| `/partner` | `partner/pages/HomePage.jsx` | Dashboard Mitra. |
| `/partner/chat` | `partner/pages/ChatPage.jsx` | Daftar percakapan. |
| `/partner/chat/:uuid` | `features/chat/components/ChatScreen` | Percakapan terpilih. |
| `/partner/pesanan` | `features/orders/pages/PartnerOrdersPage.jsx` | Daftar pesanan. |
| `/partner/pesanan/:code` | `features/orders/pages/PartnerOrderDetailPage.jsx` | Detail dan aksi pesanan. |
| `/partner/saldo` | `features/orders/pages/PartnerSaldoPage.jsx` | Saldo, ledger, rekening, dan penarikan. |
| `/partner/ulasan` | `features/orders/pages/PartnerReviewsPage.jsx` | Ulasan dan balasan Mitra. |
| `/partner/layanan` | `partner/pages/ServicesPage.jsx` | Kelola layanan yang ditawarkan. |
| `/partner/profil` | `features/profile/pages/PartnerProfilePage.jsx` | Profil dan data Mitra. |

`partner/PartnerLayout.jsx` menyediakan navigasi Beranda, Chat, Pesanan, Saldo, Ulasan, Layanan, dan Profil. Untuk pengguna yang belum disetujui, guard mengarahkan ke `/partner/status`.

## Lihat juga

- [Fitur Mitra](./FEATURES.md).
- [Alur Mitra](./FLOW.md).
- [Frontend umum](../FRONTEND.md) untuk route dan guard.

Diverifikasi terhadap commit: 8dbc80c
