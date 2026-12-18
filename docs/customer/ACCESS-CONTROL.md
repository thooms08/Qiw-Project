# Hak akses Customer

Route frontend mengarahkan pengguna ke area sesuai role, sedangkan backend memvalidasi autentikasi, role, kepemilikan, dan status resource. Aturan utama tercermin pada middleware, policy, dan pemeriksaan dalam controller.

## Akses per area

| Area atau aksi | Hak Customer | Batasan |
|---|---|---|
| Melihat beranda, katalog, detail layanan, ulasan layanan, dan syarat ketentuan | Diizinkan tanpa login. | Hanya data publik yang ditayangkan oleh katalog. |
| Membuat dan melihat order | Diizinkan setelah login. | Order terkait akun Customer; route detail harus merujuk order miliknya. |
| Membatalkan order | Diizinkan untuk order sendiri. | `OrderPolicy::cancel` membatasi ke status `waiting_payment` atau `waiting_confirmation`. |
| Mengunggah bukti pekerjaan | Diizinkan untuk order sendiri. | `OrderPolicy::uploadProof` mengharuskan status `in_progress`. |
| Merespons durasi, pembayaran, kehadiran | Diizinkan untuk order sendiri jika status bisnis mengizinkan. | Validasi status dijalankan backend. |
| Chat dan gambar pesan | Diizinkan jika merupakan peserta percakapan. | `ConversationPolicy` dan `MessagePolicy` memeriksa partisipasi. |
| Membuat/mengubah/menghapus ulasan | Hanya ulasan milik Customer yang sedang login dan order yang memenuhi syarat. | Controller memeriksa kepemilikan serta kelayakan order. |
| Mengelola profil | Diizinkan untuk akun sendiri melalui endpoint terautentikasi. | Identitas akun tidak dapat diganti dengan mengirim ID pengguna lain. |
| Akses fitur Mitra atau Admin | Tidak diizinkan. | Middleware `role` backend membatasi endpoint sesuai role. |

## Implementasi aturan

- `backend/app/Http/Middleware/CheckRole.php` memeriksa nilai role.
- `backend/app/Policies/OrderPolicy.php` memeriksa kepemilikan dan status order.
- `backend/app/Policies/ConversationPolicy.php` dan `MessagePolicy.php` membatasi chat kepada peserta.
- `backend/app/Policies/PartnerRegistrationPolicy.php` membatasi akses pendaftaran Mitra ke pemiliknya.
- Route frontend di `frontend/src/App.jsx` menggunakan `RequireAuth`, tetapi bukan pengganti otorisasi backend.

## Lihat juga

- [Autentikasi umum](../AUTHENTICATION.md).
- [Alur Customer](./FLOW.md).
- [Hak akses Mitra](../partner/ACCESS-CONTROL.md) dan [Admin](../admin/ACCESS-CONTROL.md).

Diverifikasi terhadap commit: 8dbc80c
