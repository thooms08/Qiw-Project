# Testing

Pengujian backend menggunakan PHPUnit melalui Laravel. Konfigurasi `backend/phpunit.xml` menjalankan suite Feature dan Unit dengan SQLite in-memory, cache/session array, queue sinkron, dan broadcast nonaktif.

## Menjalankan test

Dari direktori `backend/`:

```bash
php artisan test
```

Untuk menjalankan satu file:

```bash
php artisan test tests/Feature/GoogleAuthTest.php
```

Frontend menyediakan pemeriksaan ESLint:

```bash
cd frontend
npm run lint
```

## Struktur dan cakupan yang tampak

Test backend terbagi menjadi `backend/tests/Feature/` dan `backend/tests/Unit/`. Mayoritas test aplikasi yang terdaftar berada di suite Feature dan menguji alur HTTP/database.

Area yang memiliki test feature antara lain autentikasi dan Google OAuth, seeding, checkout dan Xendit, perubahan durasi, verifikasi Mitra, layanan Mitra, perubahan alamat, jumlah pekerjaan selesai dan pengalaman Mitra, ulasan, refund, penarikan, metadata berbagi layanan, serta beberapa perbaikan tahap.

Keberadaan test pada satu alur tidak berarti semua kondisi tepi atau integrasi live pihak ketiga sudah tercakup. Suite menggunakan konfigurasi lokal/test, bukan kredensial produksi layanan eksternal.

## Menambah test

- Ikuti pemisahan Feature dan Unit yang sudah dipakai.
- Gunakan database test yang disediakan `phpunit.xml`.
- Jalankan file yang diubah terlebih dahulu, lalu suite penuh bila perubahan memengaruhi beberapa area.
- Jangan menjalankan test yang mengarah ke database produksi.

## Lihat juga

- [Pengembangan](./pengembangan.md) untuk menyiapkan backend.
- [Database](./database.md) untuk migrasi dan data awal.
- [API](./api.md) untuk kelompok endpoint yang diuji.

Diverifikasi terhadap commit: 8dbc80c
