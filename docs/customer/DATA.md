# Data Customer

Data Customer tersebar pada akun, alamat, pesanan, bukti, percakapan, pembayaran, dan ulasan. Tabel yang dipakai bersama seluruh peran dijelaskan lebih lengkap di [dokumentasi database](../DATABASE.md).

## Data yang dimiliki atau diakses

| Data | Model atau tabel | Aturan penting |
|---|---|---|
| Akun, kontak, dan lokasi kerja default | `User`, `users` | Role disimpan sebagai enum aplikasi; lokasi lengkap dibutuhkan sebelum membuat order. |
| Pesanan layanan | `Order`, `orders` | Menyimpan snapshot layanan/tarif, lokasi pekerjaan, metode pembayaran, dan status. |
| Bukti pekerjaan | `OrderProof`, `order_proofs` | Foto Customer dan foto konfirmasi Mitra dibedakan oleh jenis bukti; file tersimpan privat. |
| Pembayaran | `Payment`, `payments` | Satu order dapat memiliki percobaan pembayaran berulang; external ID dan idempotency key unik. |
| Percakapan | `Conversation`, `Message`, `conversations`, `messages` | Hanya Customer dan Mitra peserta yang dapat mengakses. |
| Ulasan | `Review`, `reviews` | Ditautkan ke layanan dan order; soft delete/edited timestamp diterapkan oleh migrasi lanjutan. |
| Notifikasi | `UserNotification`, `user_notifications` | Terhubung ke pemilik akun dan dapat ditandai terbaca. |
| Perubahan profil | `ProfileChangeLog`, `profile_change_logs` | Menyimpan catatan perubahan sensitif; password tidak dicatat nilainya. |

## Perhitungan dan status

- Nilai order mencatat snapshot harga ketika dibuat agar perubahan tarif layanan berikutnya tidak mengubah order lama.
- Metode pembayaran Xendit menggunakan DP; pembayaran tunai dicatat terpisah dalam status pesanan.
- Ulasan Customer terkait dengan order selesai yang memenuhi persyaratan.
- Transisi status order dan settlement dikelola backend melalui `OrderStateService`.

## Lihat juga

- [Database](../DATABASE.md) untuk relasi dan constraint.
- [Alur Customer](./FLOW.md) untuk siklus pesanan.
- [API Customer](./API.md) untuk endpoint data.

Diverifikasi terhadap commit: 8dbc80c
