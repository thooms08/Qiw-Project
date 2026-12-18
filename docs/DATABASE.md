# Database

Skema aplikasi dikelola melalui migrasi Laravel di `backend/database/migrations/`. Domain utama mencakup akun, katalog layanan, pendaftaran Mitra, pesanan, pembayaran, percakapan, ulasan, saldo, dan operasi Admin.

## Relasi utama

```mermaid
erDiagram
    USERS ||--o| PARTNER_PROFILES : has
    USERS ||--o| PARTNER_REGISTRATIONS : submits
    USERS ||--o{ SERVICES : offers
    CATEGORIES ||--o{ SERVICE_TYPES : groups
    SERVICE_TYPES ||--o{ SERVICES : classifies
    SERVICE_TYPES ||--o{ PHYSICAL_QUESTIONS : defines
    PARTNER_REGISTRATIONS ||--o{ REGISTRATION_FILES : contains
    SERVICES ||--o{ ORDERS : booked_for
    USERS ||--o{ ORDERS : customer_or_partner
    ORDERS ||--o{ PAYMENTS : attempts
    ORDERS ||--o| REFUNDS : may_have
    ORDERS ||--o{ ORDER_STATUS_HISTORIES : records
    ORDERS ||--o{ ORDER_PROOFS : documents
    ORDERS ||--o{ ORDER_DURATION_CHANGE_REQUESTS : requests
    SERVICES ||--o{ REVIEWS : receives
    ORDERS ||--o| REVIEWS : reviewed_by_order
    REVIEWS ||--o| REVIEW_REPLIES : answered_by_partner
    USERS ||--o{ CONVERSATIONS : customer_or_partner
    CONVERSATIONS ||--o{ MESSAGES : contains
    USERS ||--o{ PARTNER_LEDGER : owns
    USERS ||--o{ PARTNER_BANK_ACCOUNTS : owns
    PARTNER_BANK_ACCOUNTS ||--o{ WITHDRAWALS : used_for
    USERS ||--o{ WITHDRAWALS : requests
    USERS ||--o{ USER_NOTIFICATIONS : receives
    USERS ||--o{ ADMIN_AUDIT_LOGS : performs
    USERS ||--o{ PARTNER_ADDRESS_CHANGE_REQUESTS : requests
```

`USERS` pada diagram juga mencakup referensi pelaku seperti Customer, Mitra, pengunggah bukti, dan Admin. Migrasi menamai foreign key tertentu secara eksplisit, misalnya `customer_id`, `partner_id`, `reviewed_by`, atau `admin_id`.

## Tabel domain

| Tabel | Tujuan dan kolom penting | Relasi, constraint, dan index |
|---|---|---|
| `users` | Akun, email/password, role, username, kontak, status suspend, lokasi, dan kolom Google OAuth yang ditambahkan migrasi berikutnya. | Email unik; menjadi induk untuk profil, layanan, order, chat, dan data audit. |
| `partner_profiles` | Biodata Mitra, domisili, koordinat, status verifikasi, NIK terenkripsi/hash, pengalaman, dan jumlah pekerjaan selesai. | `user_id` unik dan cascade delete; index status verifikasi dan koordinat. |
| `partner_registrations` | Draft wizard, jenis layanan, status, identitas, alamat KTP/domisili, jawaban fisik, langkah terakhir, dan hasil review Admin. | Satu pendaftaran per akun; NIK hash unik; relasi ke `users`, `service_types`, dan reviewer. |
| `registration_files` | Berkas privat pendaftaran seperti KTP, selfie, foto/video bukti, dan sertifikat. | Relasi ke pendaftaran; index gabungan pendaftaran dan jenis berkas. |
| `additional_proofs` | Bukti atau sertifikasi tambahan Mitra beserta status pemeriksaan Admin. | Relasi ke pemilik dan reviewer; index pemilik/jenis dan pemilik/status. |
| `partner_media`, `partner_certificates` | Media profil dan sertifikasi pendukung Mitra. | Relasi ke akun Mitra; detail kolom mengikuti migrasi terkait. |
| `categories` | Kategori risiko dan persyaratan minimum media/sertifikat. | `slug` unik; kategori memiliki banyak jenis layanan. |
| `service_types` | Jenis layanan di dalam kategori, termasuk nama, slug, ikon, dan urutan. | `slug` unik; foreign key kategori cascade delete. |
| `physical_questions` | Pertanyaan dinamis pendaftaran berdasarkan jenis layanan. | Unique pada `service_type_id` dan `key`; opsi disimpan sebagai JSON. |
| `services` | Penawaran katalog, tarif dan satuan, durasi minimum, foto/video, publikasi, dan agregat rating. | `slug` unik; relasi ke Mitra dan jenis layanan; index katalog untuk jenis/publikasi, harga, rating, views, dan unggulan. |
| `orders` | Snapshot harga, jadwal/lokasi kerja, pembayaran, komisi, status, tenggat, konfirmasi, dan penyelesaian. | `code` unik; relasi customer, Mitra, layanan; index per pemilik/status dan tenggat. |
| `order_status_histories` | Riwayat perubahan status pesanan, pelaku, dan alasan. | Foreign key order; index order dan waktu. |
| `order_duration_change_requests` | Permintaan durasi/biaya tambahan, nominal usulan, status, dan batas respons. | Relasi order, Mitra, Customer; index order/status. |
| `payments` | Percobaan invoice Xendit untuk order, nominal, status, expiry, dan data webhook. | External ID, idempotency key, dan ID event webhook unik; index order/status. |
| `refunds` | Refund otomatis atau manual, nilai, alasan, status, dan referensi Xendit. | Maksimal satu refund per order; idempotency key unik. |
| `order_proofs` | Foto bukti pekerjaan Customer dan foto konfirmasi Mitra di storage privat. | Relasi order dan uploader; index order/jenis. |
| `conversations`, `messages` | Chat Customer-Mitra, peserta, preview pesan, hitungan unread, dan pesan teks/gambar. | UUID percakapan unik; satu pasangan Customer-Mitra per percakapan; pesan terhubung ke percakapan. |
| `reviews`, `review_replies` | Rating/komentar Customer dan balasan Mitra. | Review mengacu pada layanan, user, dan order; review dapat memiliki balasan. Constraint lama antara layanan dan user diubah oleh migrasi lanjutan. |
| `partner_ledger` | Entri kredit/debit saldo Mitra untuk DP, komisi tunai, dan penyesuaian. | Idempotency key unik; index per Mitra/waktu dan Mitra/jenis. |
| `partner_bank_accounts` | Rekening Mitra untuk penarikan; nomor penuh terenkripsi dan tampilan memakai empat digit terakhir. | Relasi ke user; index user dan rekening default. |
| `withdrawals` | Permintaan penarikan, snapshot tujuan, nominal, fee, status, dan referensi pemrosesan. | Reference ID dan idempotency keys unik; relasi Mitra/rekening/reviewer. |
| `partner_address_change_requests` | Snapshot alamat lama dan alamat baru yang diajukan Mitra. | Relasi ke user dan reviewer; index pemilik/status dan status. |
| `profile_change_logs` | Audit perubahan data profil sensitif. Password hanya mencatat jenis perubahan, bukan nilainya. | Relasi ke user; index user/field dan waktu. |
| `user_notifications` | Notifikasi aplikasi dan status sudah dibaca. | Relasi ke user; index user/status baca/waktu. |
| `admin_audit_logs` | Catatan tindakan Admin yang dirancang permanen, termasuk target dan metadata. | Relasi Admin memakai `restrictOnDelete`; index pelaku/waktu, aksi/waktu, dan target. |
| `app_settings` | Nilai konfigurasi operasional seperti komisi dan batas waktu. | `key` unik; nilai disimpan sebagai teks dan dikonversi oleh aplikasi. |

Laravel juga membuat tabel pendukung seperti `personal_access_tokens`, `password_reset_tokens`, `sessions`, `cache`, `cache_locks`, `jobs`, `job_batches`, dan `failed_jobs` sesuai migrasi framework.

## Aturan data penting

- Nominal pada order, pembayaran, refund, ledger, dan penarikan disimpan sebagai bilangan Rupiah; order menyimpan snapshot harga saat pemesanan.
- Status order dipindahkan melalui `OrderStateService`, dicatat ke `order_status_histories`, dan dibroadcast.
- Order selesai setelah Customer mengunggah minimal tiga foto bukti dan Mitra mengonfirmasi penyelesaian.
- Penyelesaian keuangan menulis entri idempoten ke `partner_ledger`.
- Review memiliki `deleted_at` setelah migrasi soft delete; agregat rating hanya menghitung review aktif.
- NIK dan nomor rekening disimpan dalam bentuk terenkripsi; hash NIK dipakai untuk pengecekan duplikasi.

## Migrasi dan seeder

Jalankan migrasi dari `backend/`:

```bash
php artisan migrate
```

Data awal dijalankan melalui `php artisan db:seed`. `DatabaseSeeder` memanggil katalog, pertanyaan fisik, Admin, dua Mitra, dan layanan milik kedua Mitra. Seeder utama tidak membuat akun Customer atau data transaksi/chat/ulasan dummy.

## Lihat juga

- [Pengembangan](./DEVELOPMENT.md) untuk perintah setup.
- [Arsitektur](./ARCHITECTURE.md) untuk alur request dan business logic.
- [Data Customer](./customer/DATA.md), [Mitra](./partner/DATA.md), dan [Admin](./admin/DATA.md).

Diverifikasi terhadap commit: 8dbc80c
