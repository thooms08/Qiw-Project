# Panduan login

QIW menyediakan login dengan email atau username dan password. Customer juga dapat memulai autentikasi Google; role pengguna menentukan area yang dibuka setelah login.

## Langkah login

1. Buka route frontend `/login`.
2. Masukkan email atau username dan password akun.
3. Jika akun adalah Customer, pengguna juga dapat memilih login Google.
4. Setelah autentikasi, aplikasi mengarahkan Customer ke `/beranda`, Mitra ke `/partner`, dan Admin ke `/admin`.
5. Mitra yang belum disetujui diarahkan ke `/partner/status` sebelum memakai halaman operasional.

Google OAuth hanya tersedia untuk alur Customer. URL awal request frontend menggunakan `VITE_API_URL`; callback OAuth backend dikonfigurasi terpisah melalui `GOOGLE_REDIRECT_URI`.

## Lihat juga

- [Autentikasi dan otorisasi](./AUTHENTICATION.md).
- [Panduan Customer](./customer/README.md), [Mitra](./partner/README.md), dan [Admin](./admin/README.md).

Diverifikasi terhadap commit: 8dbc80c
