# Data Mitra

Data Mitra mencakup akun, profil dan verifikasi, katalog layanan, aktivitas pesanan, ledger, rekening, penarikan, serta ulasan. Relasi dan constraint lintas peran dijelaskan di [dokumentasi database](../database.md).

## Data utama

| Data | Model atau tabel | Aturan penting |
|---|---|---|
| Profil dan verifikasi | `PartnerProfile`, `partner_profiles` | Menyimpan status verifikasi, pengalaman, jumlah order selesai, koordinat, dan data identitas. NIK disimpan terenkripsi; hash digunakan untuk cek duplikasi. |
| Pendaftaran | `PartnerRegistration`, `partner_registrations` | Menyimpan status wizard, jenis layanan, data identitas, alamat, jawaban fisik, dan hasil review. Berkas terhubung melalui `registration_files`. |
| Media dan bukti | `PartnerMedia`, `PartnerCertificate`, `AdditionalProof` | Berkas tambahan dapat ditinjau Admin; persyaratan foto/video/sertifikat ditentukan kategori layanan. |
| Layanan | `Service`, `services` | Terhubung ke Mitra dan `ServiceType`; hanya layanan terbit dari Mitra terverifikasi dan tidak ditangguhkan yang masuk katalog publik. |
| Pesanan | `Order`, `orders` | Mitra hanya menangani order yang ditugaskan padanya. Transisi status dicatat dan jumlah pekerjaan selesai bertambah setelah completed. |
| Saldo | `PartnerLedger`, `partner_ledger` | Saldo dihitung dari jumlah entri ledger. Entri memakai idempotency key dan menjadi sumber pencatatan kredit/debit. |
| Rekening dan penarikan | `PartnerBankAccount`, `Withdrawal` | Nomor rekening terenkripsi; snapshot rekening penarikan dipertahankan. Penarikan menahan saldo dan dapat memerlukan entri pembalik bila gagal. |
| Ulasan dan balasan | `Review`, `ReviewReply` | Mitra membaca ulasan layanan dan mengelola balasan. |
| Perubahan alamat | `PartnerAddressChangeRequest` | Menyimpan alamat lama dan usulan alamat baru sampai keputusan Admin. |
| Notifikasi | `UserNotification` | Menyampaikan status verifikasi, bukti tambahan, dan pembaruan operasional. |

## Settlement dan penarikan

`OrderStateService::settle` mencatat DP bersih ke ledger pada order Xendit, atau kewajiban komisi untuk order tunai. Penarikan diproses terpisah dari settlement; alur produksi yang didokumentasikan meminta Admin mentransfer dana secara manual dan mencatat penyelesaian.

## Lihat juga

- [Database](../database.md) untuk tabel, relasi, dan constraint.
- [Alur Mitra](./alur.md) untuk proses order dan penarikan.
- [API Mitra](./api.md) untuk endpoint.

Diverifikasi terhadap commit: 8dbc80c
