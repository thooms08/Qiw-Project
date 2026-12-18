# Alur Mitra

Mitra menyelesaikan pendaftaran dan pemeriksaan Admin sebelum mengelola layanan atau menerima pesanan. Setelah order selesai, backend mencatat settlement ke ledger dan Customer dapat memberi ulasan.

## Pendaftaran dan aktivasi

```mermaid
flowchart TD
    A[Daftar sebagai Mitra] --> B[Isi wizard dan unggah dokumen]
    B --> C[Kirim pendaftaran]
    C --> D[Admin meninjau]
    D -->|Disetujui| E[Area operasional terbuka]
    D -->|Ditolak| F[Lihat alasan dan lengkapi ulang]
    F --> C
    E --> G[Kelola layanan]
```

Kategori layanan menentukan kebutuhan dokumen. Seeder katalog mengatur tingkat risiko, verifikasi, dan jumlah minimum foto, video, serta sertifikat.

## Menangani pesanan

```mermaid
flowchart TD
    A[Terima order masuk] --> B{Keputusan Mitra}
    B -->|Tolak atau tidak merespons| C[Order ditolak atau kedaluwarsa]
    B -->|Terima| D[Berangkat menuju lokasi]
    D --> E[Konfirmasi tiba]
    E --> F{Customer berada di lokasi?}
    F -->|Tidak| G[Proses klaim tidak hadir atau auto-cancel sesuai aturan]
    F -->|Ya| H{Minta durasi tambahan?}
    H -->|Ya| I[Ajukan durasi dan biaya]
    I --> J[Customer menyetujui, menolak, atau waktu habis]
    J --> K[Mulai pekerjaan]
    H -->|Tidak| K
    K --> L[Unggah foto konfirmasi Mitra]
    L --> M[Customer unggah minimal 3 foto bukti]
    M --> N[Kedua sisi konfirmasi]
    N --> O[Order completed dan ledger diselesaikan]
```

State machine di `OrderStateService` membatasi transisi. Order tunai mencatat kewajiban komisi pada ledger; order Xendit mengkreditkan bagian DP bersih setelah order selesai. Mitra mengajukan penarikan setelah menyiapkan rekening, lalu menunggu pemeriksaan dan penyelesaian Admin.

## Lihat juga

- [Alur Customer](../customer/FLOW.md) untuk langkah Customer pada order yang sama.
- [Alur Admin](../admin/FLOW.md) untuk verifikasi, perubahan alamat, dan penarikan.
- [Data Mitra](./DATA.md) untuk saldo dan relasi data.

Diverifikasi terhadap commit: 8dbc80c
