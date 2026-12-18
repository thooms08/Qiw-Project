# Hak akses Mitra

API operasional Mitra menggunakan autentikasi Sanctum dan middleware role. Operasi terhadap layanan, pesanan, rekening, ulasan, serta pengajuan harus tetap dibatasi pada data milik Mitra yang sedang login.

## Batasan akses

| Sumber daya atau aksi | Hak Mitra | Batasan |
|---|---|---|
| Pendaftaran sendiri | Membaca, melengkapi, mengirim, dan melihat status. | Policy pendaftaran membatasi akses ke `user_id` pemilik; perubahan wizard hanya saat draft. |
| Berkas pendaftaran | Mengunggah dan menghapus berkas sendiri; file dibuka melalui route khusus. | Route file memakai tanda tangan dan pemeriksaan pemilik. |
| Layanan | CRUD dan mengubah status publikasi layanan sendiri. | Controller layanan harus mengikat record pada Mitra aktif. |
| Order | Melihat dan menjalankan aksi pada order yang ditugaskan kepadanya. | `OrderPolicy::partnerAction` memeriksa `partner_id`; status menentukan aksi yang bisa dilakukan. |
| Bukti order | Mengunggah konfirmasi pada order terkait dan melihat bukti hanya sebagai peserta order. | Policy order membatasi bukti ke Customer atau Mitra peserta. |
| Chat | Melihat dan mengirim pesan di percakapan yang diikuti. | `ConversationPolicy` memeriksa partisipasi; gambar pesan memakai `MessagePolicy`. |
| Ledger, rekening, dan penarikan | Melihat atau mengubah data keuangan milik sendiri. | Rekening dan penarikan terkait `partner_id`/user login; aksi Admin terpisah. |
| Balasan ulasan | Membalas ulasan layanan milik Mitra. | Balasan hanya boleh dikelola oleh Mitra pemiliknya. |
| Perubahan alamat domisili | Membuat pengajuan sebagai Mitra terverifikasi dan membatalkan pengajuan pending miliknya. | Admin memutuskan; alamat KTP tetap terkunci. |
| Fitur Customer atau Admin | Tidak diizinkan. | Middleware role memblokir endpoint lintas peran. |

## Implementasi aturan

- `backend/app/Http/Middleware/CheckRole.php` memeriksa role.
- `backend/app/Policies/OrderPolicy.php`, `ConversationPolicy.php`, `MessagePolicy.php`, `PartnerRegistrationPolicy.php`, dan `PartnerAddressChangePolicy.php` mengatur kepemilikan dan partisipasi.
- Route frontend memakai `RequireAuth` serta pemeriksaan status pendaftaran Mitra di `frontend/src/App.jsx`.
- Route guard frontend tidak menggantikan pemeriksaan backend.

## Lihat juga

- [Autentikasi umum](../AUTHENTICATION.md).
- [Alur Mitra](./FLOW.md).
- [Hak akses Customer](../customer/ACCESS-CONTROL.md) dan [Admin](../admin/ACCESS-CONTROL.md).

Diverifikasi terhadap commit: 8dbc80c
