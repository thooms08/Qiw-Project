# Autentikasi dan otorisasi

Backend memakai Laravel Sanctum untuk melindungi API, sedangkan frontend menyimpan identitas sesi client dan memilih area aplikasi berdasarkan role. Pembatasan di frontend membantu navigasi, tetapi akses data tetap harus dijaga oleh middleware dan policy backend.

## Login dan pemulihan sesi

1. Pengguna masuk melalui halaman `/login`. Customer juga dapat memulai Google OAuth.
2. Frontend menyimpan token autentikasi dan data pengguna melalui `AuthContext`.
3. Saat aplikasi dimuat, frontend membaca token lokal dan meminta data pengguna terbaru melalui endpoint `/api/auth/me`.
4. Jika token lokal kedaluwarsa atau request verifikasi gagal, frontend menghapus token dan data pengguna dari local storage.
5. Logout meminta backend mengakhiri sesi token, lalu membersihkan data lokal.

Google OAuth memiliki endpoint redirect, callback, dan exchange. `GOOGLE_REDIRECT_URI` menentukan callback backend; `VITE_API_URL` menentukan host API yang dipanggil browser pada awal proses. Keduanya memiliki fungsi berbeda.

## Pengarahan peran

Nilai role adalah `customer`, `partner`, dan `admin`, sebagaimana didefinisikan di `backend/app/Enums/Role.php`.

| Peran | Tujuan setelah login | Pembatasan frontend |
|---|---|---|
| Customer | `/beranda` | Route customer memakai `RequireAuth` dengan `requiredRole="customer"`. |
| Mitra | `/partner` | Route memakai `RequireAuth`; area operasional memeriksa status pendaftaran. |
| Admin | `/admin` | Route memakai `RequireAuth` dengan `requiredRole="admin"`. |

Middleware `role` di backend mencegah akses endpoint lintas peran. Endpoint yang hanya memerlukan login menggunakan `auth:sanctum`; kepemilikan resource selanjutnya dibatasi di controller atau policy terkait.

## Endpoint autentikasi utama

| Method | Path | Fungsi |
|---|---|---|
| `POST` | `/api/auth/login` | Login email atau username dan password. |
| `POST` | `/api/auth/register` | Pendaftaran Customer. |
| `GET` | `/api/auth/google/redirect` | Memulai Google OAuth. |
| `GET` | `/api/auth/google/callback` | Menerima callback OAuth. |
| `POST` | `/api/auth/google/exchange` | Menukar hasil callback untuk autentikasi aplikasi. |
| `GET` | `/api/auth/me` | Mengambil pengguna yang sedang login. |
| `POST` | `/api/auth/logout` | Logout. |

## Hal yang perlu diperhatikan

- Perubahan nilai role harus konsisten pada enum backend, middleware, respons autentikasi, route guard, dan halaman frontend.
- Jangan mengandalkan route guard frontend sebagai satu-satunya kontrol akses.
- Redirect Google harus cocok persis antara konfigurasi backend dan Google Cloud Console.
- Jangan memasukkan nilai rahasia OAuth ke dokumentasi atau bundle frontend.

## Lihat juga

- [API umum](./API.md) dan [struktur project](./PROJECT-STRUCTURE.md).
- [Indeks Customer](./customer/README.md), [Mitra](./partner/README.md), dan [Admin](./admin/README.md).
- [Panduan deploy produksi](../DEPLOY-PRODUCTION.md) untuk konfigurasi OAuth produksi.

Diverifikasi terhadap commit: 8dbc80c
