# Pendaftaran Customer

Pendaftaran Customer tersedia melalui halaman publik `/daftar`. Formulir frontend mengirim data ke endpoint `POST /api/auth/register`; akun kemudian dapat dipakai untuk login dan menggunakan fitur pemesanan.

## Langkah pendaftaran

1. Buka `/daftar`.
2. Isi semua kolom yang diminta pada formulir dan kirim pendaftaran.
3. Jika pendaftaran berhasil, masuk menggunakan akun tersebut melalui `/login`.
4. Lengkapi lokasi profil sebelum membuat pesanan jika aplikasi meminta data lokasi yang belum tersedia.

Implementasi form berada di `frontend/src/auth/RegisterCustomer.jsx`; validasi dan pembuatan akun berada pada `AuthController` di backend.

## Lihat juga

- [Panduan login](../LOGIN.md).
- [Fitur Customer](./FEATURES.md) dan [alur pemesanan](./FLOW.md).
- [Autentikasi umum](../AUTHENTICATION.md).

Diverifikasi terhadap commit: 8dbc80c
