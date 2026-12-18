# Alur Customer

Alur utama Customer dimulai dari penemuan layanan, lalu checkout, pelaksanaan oleh Mitra, konfirmasi bukti, dan ulasan. Status dan perubahan status dikendalikan backend, bukan hanya tampilan frontend.

## Pemesanan dan penyelesaian

```mermaid
flowchart TD
    A[Temukan layanan] --> B[Lihat detail dan tarif]
    B --> C[Checkout]
    C --> D{Metode pembayaran}
    D -->|Tunai| E[Menunggu konfirmasi Mitra]
    D -->|Xendit| F[Bayar DP dan tunggu status pembayaran]
    F --> E
    E --> G{Mitra menerima?}
    G -->|Tidak atau melewati batas waktu| H[Ditolak atau kedaluwarsa]
    G -->|Ya| I[Mitra menuju lokasi]
    I --> J[Mitra tiba]
    J --> K{Ada permintaan tambahan durasi?}
    K -->|Ya| L[Customer menyetujui atau menolak]
    L -->|Setuju| M[Pekerjaan berjalan dengan usulan baru]
    L -->|Tolak atau kedaluwarsa| N[Durasi awal tetap berlaku]
    K -->|Tidak| N
    M --> O[Customer unggah minimal 3 foto]
    N --> O
    O --> P[Mitra konfirmasi selesai]
    P --> Q[Pesanan selesai dan settlement]
    Q --> R[Customer memberi ulasan]
```

Status yang didefinisikan untuk order meliputi `waiting_payment`, `waiting_confirmation`, `on_the_way`, `partner_arrived`, `waiting_duration_approval`, `in_progress`, `pending_customer_confirm`, `completed`, `cancelled`, `rejected`, `expired`, dan `refunded`. Jalur transisi yang diizinkan dikelola di `backend/app/Services/OrderStateService.php`; tidak semua status memiliki aksi Customer.

## Syarat dan serah-terima

- Untuk membuat order, Customer perlu melengkapi lokasi yang diwajibkan backend.
- Pesanan Xendit menunggu pembayaran sebelum diteruskan ke konfirmasi Mitra.
- Mitra menentukan apakah menerima pesanan. Customer kemudian dapat berkomunikasi dan memantau progres.
- Permintaan tambahan durasi memiliki waktu kedaluwarsa; jika tidak disetujui tepat waktu, durasi awal berlaku.
- Foto bukti Customer diunggah selama pekerjaan. Mitra mengunggah konfirmasi penyelesaian; kedua sisi diperlukan untuk menandai order selesai.
- Setelah order selesai, Customer dapat memberi ulasan yang dikaitkan dengan order tersebut.

## Lihat juga

- [Fitur Customer](./FEATURES.md).
- [API Customer](./API.md).
- [Alur Mitra](../partner/FLOW.md) dan [alur Admin](../admin/FLOW.md).
- [Database](../DATABASE.md) untuk status dan relasi pesanan.

Diverifikasi terhadap commit: 8dbc80c
