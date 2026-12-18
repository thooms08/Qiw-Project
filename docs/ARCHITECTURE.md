# Arsitektur aplikasi

QIW menggunakan Laravel sebagai API dan server file frontend, sedangkan antarmuka dibangun dengan React. Saat produksi, hasil build React berada di `backend/public/` agar frontend dan API memakai satu origin.

## Lapisan aplikasi

| Lapisan | Tanggung jawab | Lokasi utama |
|---|---|---|
| Antarmuka | Halaman, routing sisi klien, state autentikasi, dan pemanggilan API. | `frontend/src/` |
| HTTP API | Routing, autentikasi, validasi request, dan serialisasi respons. | `backend/routes/api.php`, `backend/app/Http/` |
| Aturan bisnis | Pengelolaan status pesanan, perubahan durasi, pembayaran, dan penyimpanan media. | `backend/app/Services/`, `backend/app/Support/`, controller dan job |
| Persistensi | Model Eloquent, relasi, skema, dan data awal. | `backend/app/Models/`, `backend/database/` |
| Realtime dan pekerjaan terjadwal | Broadcast chat/perubahan status, pekerjaan antrean, dan scheduler. | `backend/app/Events/`, `backend/app/Jobs/`, `backend/routes/console.php` |

## Alur request

```mermaid
sequenceDiagram
    participant B as Browser
    participant R as React
    participant A as Laravel API
    participant S as Service atau Controller
    participant D as MySQL
    participant X as Layanan eksternal

    B->>R: Buka halaman aplikasi
    R->>A: Request HTTP ke /api
    A->>A: Middleware autentikasi dan role
    A->>S: Validasi dan proses aturan aplikasi
    S->>D: Baca atau ubah data
    D-->>S: Hasil query
    opt Integrasi diperlukan
        S->>X: Panggilan layanan eksternal
        X-->>S: Hasil integrasi
    end
    S-->>A: Data atau error terstruktur
    A-->>R: Respons JSON
    R-->>B: Perbarui tampilan
```

Laravel memasang route API dari `backend/routes/api.php` dan route web dari `backend/routes/web.php`. Route web menyediakan fallback ke `backend/public/index.html` untuk route React Router yang bukan API, serta route publik `/layanan/{slug}` untuk metadata tautan berbagi.

## Integrasi

- Google OAuth menangani redirect dan callback melalui `GoogleAuthController`.
- Xendit digunakan oleh `XenditService` untuk invoice pembayaran dan pemrosesan refund; callback masuk melalui `XenditWebhookController`.
- Pusher dipakai untuk broadcast realtime. Otorisasi channel percakapan didefinisikan di `backend/routes/channels.php`.
- Email, penyimpanan cloud, atau layanan eksternal lain tidak dapat dipastikan aktif hanya dari konfigurasi yang dibaca.

## Lihat juga

- [Autentikasi](./AUTHENTICATION.md) menjelaskan token dan pembatasan route.
- [API](./API.md) merangkum kelompok route.
- [Struktur project](./PROJECT-STRUCTURE.md) memetakan kode menurut lokasi.
- [Infrastruktur](./INFRASTRUCTURE.md) menjelaskan build dan deployment.

Diverifikasi terhadap commit: 8dbc80c
