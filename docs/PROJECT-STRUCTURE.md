# Struktur project

Repository ini memisahkan backend Laravel dan frontend React dalam dua direktori utama. Folder hasil build dan dependensi tidak dicantumkan karena bukan sumber aplikasi.

## Pohon direktori

```text
.
├── backend/
│   ├── app/                 # Kode aplikasi Laravel
│   ├── bootstrap/           # Bootstrap aplikasi dan middleware
│   ├── config/              # Konfigurasi Laravel dan integrasi
│   ├── database/            # Migrasi, factory, dan seeder
│   ├── public/              # Document root dan hasil build frontend
│   ├── routes/              # Route API, web, channel, dan scheduler
│   └── tests/               # Feature dan unit tests
├── frontend/
│   ├── public/              # Aset statis frontend
│   └── src/                 # Komponen, halaman, dan API client React
├── docs/                    # Dokumentasi project
├── DEPLOY-PRODUCTION.md     # Panduan deploy produksi
└── README.md                # Ringkasan produk dan fitur
```

## Backend

- `backend/app/Http/Controllers/` menghubungkan HTTP request ke proses aplikasi. Subdirektori `Admin/` dan `Partner/` mengelompokkan controller khusus peran.
- `backend/app/Models/` berisi model Eloquent dan relasi data.
- `backend/app/Policies/` membatasi akses terhadap percakapan, pesan, pesanan, profil, pendaftaran, dan perubahan alamat.
- `backend/app/Services/` menampung logika lintas-controller, termasuk alur status pesanan, perubahan durasi, dan integrasi Xendit.
- `backend/app/Jobs/` berisi pekerjaan asinkron atau pekerjaan yang dijadwalkan, misalnya pembatalan, penyelesaian, dan retry refund.
- `backend/app/Events/` dan `backend/app/Broadcasting/` menangani event realtime.
- `backend/routes/` menjadi titik awal untuk menelusuri endpoint dan jadwal perintah.
- `backend/database/migrations/` adalah sumber skema database; jangan menyimpulkan struktur terkini hanya dari model.
- `backend/database/seeders/` menyediakan data referensi dan akun awal.
- `backend/tests/` menguji perilaku API dan aturan bisnis.

## Frontend

- `frontend/src/App.jsx` mendefinisikan route halaman dan pembatasan berdasarkan peran.
- `frontend/src/auth/` berisi halaman login, pendaftaran, dan callback OAuth.
- `frontend/src/customer/`, `frontend/src/partner/`, dan `frontend/src/features/admin/` berisi layout serta halaman utama masing-masing peran.
- `frontend/src/features/` mengelompokkan fitur lintas halaman, seperti autentikasi, katalog, pesanan, chat, profil, dan administrasi.
- `frontend/src/components/` berisi komponen layout dan UI bersama.
- `frontend/src/lib/` berisi utilitas lintas fitur, termasuk konfigurasi Axios.
- `frontend/public/` menyimpan manifest PWA, ikon, dan aset statis.

## File penting

| File | Peran |
|---|---|
| `backend/routes/api.php` | Endpoint JSON dan middleware akses. |
| `backend/routes/web.php` | Route publik dan fallback aplikasi React. |
| `backend/bootstrap/app.php` | Pemasangan route, proxy, middleware, dan format exception. |
| `backend/routes/console.php` | Jadwal perintah aplikasi. |
| `frontend/src/App.jsx` | Peta route frontend dan guard halaman. |
| `frontend/src/lib/axios.js` | Base URL API, header, token, dan penanganan respons 401. |
| `frontend/vite.config.js` | Konfigurasi build dan proxy development. |

## Lihat juga

- [Arsitektur](./ARCHITECTURE.md) untuk hubungan antar lapisan.
- [Frontend](./FRONTEND.md) untuk routing dan komponen.
- [Database](./DATABASE.md) untuk entitas dan migrasi.

Diverifikasi terhadap commit: 8dbc80c
