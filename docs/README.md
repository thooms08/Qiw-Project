# Dokumentasi QIW

QIW adalah aplikasi pemesanan layanan harian yang menghubungkan Customer dengan Mitra dan menyediakan alat operasional untuk Admin. Dokumentasi ini menjelaskan arsitektur, pengembangan, data, API, serta fitur tiap peran berdasarkan implementasi project.

## Pemetaan peran

| Folder dokumentasi | Nama peran di kode | Nilai role |
|---|---|---|
| `customer/` | Customer | `customer` |
| `partner/` | Mitra | `partner` |
| `admin/` | Admin | `admin` |

Ketiga peran tersebut didefinisikan di `backend/app/Enums/Role.php`. Tidak ditemukan peran aplikasi lain pada enum tersebut.

## Dokumen umum

| Dokumen | Isi |
|---|---|
| [Arsitektur](./arsitektur.md) | Lapisan aplikasi, alur request, dan integrasi eksternal. |
| [Struktur project](./struktur-project.md) | Peta folder dan file penting untuk mulai memahami repository. |
| [Infrastruktur](./infrastruktur.md) | Runtime, konfigurasi, build, dan deploy. |
| [Database](./database.md) | Entitas, relasi, migrasi, dan seeder. |
| [Autentikasi](./autentikasi.md) | Login, token, peran, dan pembatasan route. |
| [Frontend](./frontend.md) | Routing, guard, pemanggilan API, dan aset frontend. |
| [Pengembangan](./pengembangan.md) | Persiapan dan langkah menjalankan project secara lokal. |
| [Testing](./testing.md) | Perintah dan cakupan pengujian yang tersedia. |
| [Konvensi](./konvensi.md) | Pola penamaan, struktur kode, dan lint project. |
| [API](./api.md) | Kelompok endpoint API dan aksesnya. |
| [Login](./LOGIN.md) | Langkah masuk dengan password atau Google OAuth untuk Customer. |

## Dokumen peran

### Admin

- [Indeks Admin](./admin/README.md): pengantar panel dan kumpulan dokumen Admin.
- [Fitur Admin](./admin/fitur.md): fitur operasional yang tersedia bagi Admin.
- [Halaman Admin](./admin/halaman.md): peta route panel dan fungsi tiap halaman.
- [Alur Admin](./admin/alur.md): alur review dan proses transaksi manual.
- [API Admin](./admin/api.md): endpoint panel dan kelompok operasinya.
- [Hak akses Admin](./admin/hak-akses.md): batas role dan izin backend.
- [Data Admin](./admin/data.md): data review, transaksi, pengaturan, dan audit.

### Mitra

- [Indeks Mitra](./partner/README.md): pengantar area Mitra dan kumpulan dokumennya.
- [Pendaftaran Mitra](./partner/REGISTER.md): langkah mengirim pendaftaran untuk ditinjau.
- [Fitur Mitra](./partner/fitur.md): fitur pendaftaran, layanan, order, dan saldo.
- [Halaman Mitra](./partner/halaman.md): peta route dan menu Mitra.
- [Alur Mitra](./partner/alur.md): alur verifikasi, pekerjaan, dan settlement.
- [API Mitra](./partner/api.md): endpoint pendaftaran dan operasi Mitra.
- [Hak akses Mitra](./partner/hak-akses.md): aturan pemilik data dan aksi Mitra.
- [Data Mitra](./partner/data.md): profil, katalog, saldo, dan penarikan.

### Customer

- [Indeks Customer](./customer/README.md): pengantar layanan Customer dan dokumen terkait.
- [Pendaftaran Customer](./customer/REGISTER.md): langkah membuat akun Customer.
- [Fitur Customer](./customer/fitur.md): katalog, pesanan, chat, bukti, dan ulasan.
- [Halaman Customer](./customer/halaman.md): peta halaman dan navigasi Customer.
- [Alur Customer](./customer/alur.md): alur memilih layanan hingga memberi ulasan.
- [API Customer](./customer/api.md): endpoint katalog, order, chat, dan profil.
- [Hak akses Customer](./customer/hak-akses.md): batas data dan aksi Customer.
- [Data Customer](./customer/data.md): akun, pesanan, pembayaran, dan ulasan.

## Stack ringkas

- Backend: PHP `^8.3`, Laravel `^13.17`, Laravel Sanctum `^4.5`.
- Frontend: React `^19.3.1`, React Router `^7.18.7`, Vite `^8.4.0`.
- Database aplikasi produksi: MySQL. Konfigurasi pengujian PHPUnit menggunakan SQLite in-memory.
- Integrasi yang tampak pada konfigurasi: Google OAuth, Xendit, dan Pusher.

## Lihat juga

- [README repository](../README.md) untuk ringkasan fitur dan setup yang sudah ada.
- [Panduan deploy produksi](../DEPLOY-PRODUCTION.md) untuk konfigurasi server `qiw.biz.id`.

Diverifikasi terhadap commit: 8dbc80c
