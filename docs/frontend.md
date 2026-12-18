# Frontend

Frontend adalah aplikasi React satu halaman yang menggunakan React Router untuk navigasi. Saat produksi, hasil Vite ditempatkan di `backend/public/` dan Laravel menyediakan fallback agar route sisi klien tetap dapat dibuka langsung.

## Pembagian sumber

| Lokasi | Tanggung jawab |
|---|---|
| `frontend/src/App.jsx` | Daftar route, redirect awal, dan guard peran. |
| `frontend/src/auth/` | Login, pendaftaran, dan callback Google. |
| `frontend/src/customer/` | Layout dan halaman Customer. |
| `frontend/src/partner/` | Layout dan halaman Mitra. |
| `frontend/src/features/admin/` | Layout, API, komponen, dan halaman Admin. |
| `frontend/src/features/` | Modul fitur lintas halaman, termasuk katalog, pesanan, chat, profil, dan autentikasi. |
| `frontend/src/components/` | Komponen layout dan komponen UI bersama. |
| `frontend/src/lib/axios.js` | Klien HTTP API dan interceptor. |
| `frontend/public/` | Manifest, ikon, dan aset publik. |

## Routing dan guard

| Area | Route utama |
|---|---|
| Publik | `/`, `/login`, `/daftar`, `/daftar-mitra`, `/layanan/:slug`, `/syarat-ketentuan` |
| Customer | `/beranda`, `/beranda/katalog`, `/beranda/cari`, `/beranda/pesanan`, `/beranda/chat`, `/beranda/ulasan`, `/beranda/profil` |
| Mitra | `/partner`, `/partner/status`, `/partner/pesanan`, `/partner/chat`, `/partner/saldo`, `/partner/ulasan`, `/partner/layanan`, `/partner/profil` |
| Admin | `/admin`, `/admin/verifikasi-mitra`, `/admin/bukti-tambahan`, `/admin/ubah-alamat`, `/admin/pengguna`, `/admin/order`, `/admin/refund`, `/admin/pengaturan`, `/admin/audit`, `/admin/penarikan` |

Halaman checkout `/pesan/:slug` memerlukan autentikasi Customer. Route publik `/layanan/:slug` juga digunakan untuk membuka detail layanan tanpa masuk. Perbedaan ini berasal dari route definitions pada `frontend/src/App.jsx`.

`RequireAuth` membatasi halaman berdasarkan autentikasi dan role. Mitra melewati pemeriksaan tambahan status pendaftaran sebelum membuka area operasional.

## API dan tampilan

Klien Axios menggunakan `VITE_API_URL`, dengan fallback relatif `/api`. Pada development, Vite meneruskan `/api` dan `/uploads` ke backend lokal atau ke `VITE_BACKEND_URL`. Pada produksi, `VITE_API_URL` harus diatur sebelum build karena nilainya tertanam dalam bundle.

Komponen bersama tersedia di `frontend/src/components/`; warna dan token styling tambahan didefinisikan dalam `frontend/tailwind.config.js`. Lint frontend dijalankan melalui `npm run lint`.

## PWA

Project menyertakan `PwaPrompt` dan aset manifest/ikon di frontend. Strategi caching dan perilaku service worker perlu diperiksa pada implementasi yang sedang dipakai sebelum diubah; jangan mengasumsikan perubahan bundle langsung terlihat pada browser yang masih menyimpan aset lama.

## Lihat juga

- [Autentikasi](./autentikasi.md) untuk token dan role.
- [Struktur project](./struktur-project.md) untuk peta direktori.
- [Pengembangan](./pengembangan.md) dan [infrastruktur](./infrastruktur.md) untuk dev server dan build produksi.
- Dokumentasi halaman peran: [Customer](./customer/halaman.md), [Mitra](./partner/halaman.md), [Admin](./admin/halaman.md).

Diverifikasi terhadap commit: 8dbc80c
