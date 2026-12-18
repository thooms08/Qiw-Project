# Konvensi project

Dokumen ini merangkum pola yang terlihat pada kode dan konfigurasi lint. Gunakan pola yang sudah ada saat menambah fitur agar penamaan, pembagian tanggung jawab, dan pengujian tetap konsisten.

## Struktur dan penamaan

- Backend mengikuti pemisahan Laravel: controller HTTP di `backend/app/Http/Controllers/`, model di `backend/app/Models/`, policy di `backend/app/Policies/`, service di `backend/app/Services/`, dan event/job pada direktori masing-masing.
- Controller fitur Admin dan Mitra dikelompokkan di subdirektori `Admin/` dan `Partner/`.
- Nama class dan komponen React menggunakan PascalCase, misalnya `CustomerOrderDetailPage`.
- Frontend membagi komponen reusable di `frontend/src/components/`, sedangkan fitur berbasis domain dikelompokkan di `frontend/src/features/`.
- Enum role memakai nama case PascalCase dan nilai string huruf kecil (`Customer` -> `customer`).
- Path route menggunakan kata berbahasa Inggris atau Indonesia sesuai fitur yang telah ada; periksa route dan API client terkait sebelum menambah endpoint baru.

## Aturan implementasi yang terlihat

- Perubahan status order dipusatkan di `OrderStateService`, yang memvalidasi transisi, mencatat histori, dan memperbarui ledger saat settlement.
- Otorisasi resource menggunakan policy untuk order, percakapan, pesan, pendaftaran, dan perubahan alamat.
- Data sensitif tertentu disimpan terenkripsi dan/atau dicatat hash, bukan sebagai teks biasa.
- React memakai klien Axios bersama di `frontend/src/lib/axios.js` agar base URL, header, token, dan penanganan respons konsisten.
- Skema database diubah melalui migrasi Laravel; data referensi dan data awal diisi melalui seeder.

## Format dan pemeriksaan

| Area | Pemeriksaan |
|---|---|
| Frontend | `npm run lint` menjalankan ESLint dengan aturan JavaScript, React Hooks, dan React Refresh dari `frontend/eslint.config.js`. |
| Frontend build | `npm run build` menjalankan Vite. |
| PHP | Laravel Pint tersedia sebagai dependency development pada `backend/composer.json`. |
| Backend test | PHPUnit dijalankan melalui `php artisan test` dari `backend/`. |

`frontend/tailwind.config.js` memuat warna brand, warna fungsional, font, radius, dan shadow yang dipakai oleh utility class. Untuk UI, gunakan token yang sudah tersedia sebelum menambah nilai baru.

## Lihat juga

- [Struktur project](./PROJECT-STRUCTURE.md).
- [Frontend](./FRONTEND.md).
- [Testing](./TESTING.md).

Diverifikasi terhadap commit: 8dbc80c
