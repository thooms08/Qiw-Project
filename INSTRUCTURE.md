# INSTRUCTURE.md — Fitur ChatBox Realtime (Customer ↔ Mitra)

Dokumen ini adalah instruksi untuk AI Agent agar membangun **fitur ChatBox realtime antara Customer dan Mitra** menggunakan **Pusher Channels** pada platform jasa harian on-demand.

Tujuan fitur: memudahkan koordinasi detail pekerjaan dan titik lokasi **tanpa harus membagikan nomor pribadi**, sekaligus menyimpan jejak percakapan yang bisa ditinjau admin bila terjadi sengketa.

---

## 0. Aturan Wajib Sebelum Mulai Coding

1. **Baca dulu seluruh file instruksi dan lampiran yang disertakan** di perintah ini, di antaranya `STYLE.md`, `STRUCTURE.md`, folder `.agents/`, serta file instruksi lain yang ada. Semuanya adalah acuan utama.
2. **Pelajari project yang sudah ada secara langsung**: fitur yang sudah dibangun (misalnya katalog dan autentikasi), komponen yang sudah tersedia, pola routing, pola pemanggilan API, dan konvensi penamaan. Ikuti struktur dan konvensi yang sudah ada. Jangan berasumsi, dan jangan membuat struktur sendiri yang bertentangan.
3. **Seluruh tampilan wajib mengikuti `STYLE.md`**, termasuk pewarnaan, tipografi, spacing, dan gaya komponen. Warna bubble chat juga harus diambil dari sistem warna di `STYLE.md`.
4. Ikuti skill AI dan aturan di `.agents/` sebagai standar pengembangan.
5. **Fitur harus berjalan lancar tanpa error sedikit pun**: tidak ada error di console browser, log Laravel, respons API, migrasi, maupun seeder. Uji alur lengkap dengan dua akun berbeda (Customer dan Mitra) sebelum menyatakan selesai.
6. **Setelah seluruh pengembangan dan pengujian selesai, wajib membuat `REPORT.md`** (aturan lengkap di bagian 9). Pekerjaan belum dianggap selesai sebelum laporan dibuat.

---

## 1. Konteks Proyek (Ringkas)

- **Aktor:** Customer (pemesan jasa), Mitra (penyedia jasa), Admin (verifikasi dan pengelola).
- **Teknologi:**
  - Backend: PHP, Laravel 13, REST API, Sanctum
  - Database: MySQL
  - Frontend: React.js, React Router, TailwindCSS, Vite
  - Realtime: **Pusher Channels** (cluster `ap1`, Asia Pasifik/Singapura)
- **Arsitektur:** frontend React dan backend Laravel terpisah dan berkomunikasi lewat REST API. Backend hanya menyediakan endpoint JSON, sehingga autentikasi dan otorisasi channel realtime harus bekerja dengan pola API terpisah (Sanctum), bukan sesi web biasa.

---

## 2. Cakupan dan Batasan Tahap Ini

**Termasuk:**
- Daftar percakapan dan ruang chat untuk Customer dan Mitra.
- Pesan teks dan pesan foto secara realtime.
- Top bar identitas lawan bicara.
- Penyimpanan foto yang aman, konversi ke format WebP.
- Penanda belum dibaca, status terbaca, dan data dummy.

**Tidak termasuk (jangan dibangun sekarang):** pemesanan, pembayaran, panggilan suara/video, tombol SOS, pengiriman video atau dokumen lewat chat, dan fitur lain di luar chat.

Titik masuk chat dari sisi Customer adalah halaman detail layanan di katalog (tombol "Chat Mitra"), selain dari daftar percakapan di menu navigasi.

---

## 3. Instruksi Pusher (Realtime)

### 3.1 Konfigurasi
- Gunakan konfigurasi broadcasting bawaan Laravel dengan driver Pusher, mengikuti dokumentasi resmi Laravel untuk versi yang dipakai.
- **Kredensial Pusher (app id, key, secret, cluster) sudah disediakan di file `.env` backend.** Jangan meminta atau membuat kredensial baru, dan jangan menimpa nilai yang sudah ada. Cukup **periksa nama variabelnya** di `.env`, lalu sesuaikan konfigurasi broadcasting Laravel agar membaca variabel yang sudah ada tersebut. Bila ada variabel pendukung yang belum ada (misalnya driver broadcasting), tambahkan tanpa mengubah nilai kredensial.
- Cluster yang dipakai adalah `ap1`. Pastikan nilai di `.env` sesuai.
- **Secret hanya boleh ada di backend.** Frontend hanya membutuhkan **key** dan **cluster** lewat variabel lingkungan Vite. Kedua nilai itu tidak rahasia, jadi boleh dirujuk dari `.env` backend ke variabel lingkungan frontend. **Jangan pernah menyalin secret ke frontend.** Bila nilai tidak bisa diisi otomatis, beri tahu di laporan variabel apa yang harus diisi manual.
- **Jangan menuliskan nilai kredensial asli** di kode, file contoh environment, maupun laporan. File contoh environment cukup berisi nama variabel dengan nilai kosong atau placeholder.
- Setelah konfigurasi, **verifikasi koneksi Pusher** benar-benar berfungsi (misalnya event uji terkirim dan diterima) sebelum melanjutkan ke fitur lain, dan catat hasilnya di laporan.
- Di frontend gunakan Laravel Echo dengan pusher-js, dikonfigurasi satu kali secara global, lalu dipakai ulang oleh Customer dan Mitra.

### 3.2 Channel dan Event
- Gunakan **private channel** per percakapan sehingga hanya dua peserta yang bisa mendengarkan. Jangan gunakan channel publik.
- **Otorisasi channel** harus memakai autentikasi Sanctum sesuai pola frontend-backend terpisah. Pastikan endpoint otorisasi broadcasting terdaftar, terlindungi, dan diakses frontend dengan token yang sama seperti request API lain.
- Otorisasi memastikan pengguna adalah **peserta percakapan tersebut** (sebagai Customer atau Mitra). Selain itu ditolak.
- Broadcast event setiap ada pesan baru. Event membawa data ringkas pesan (id, pengirim, tipe, isi teks atau referensi gambar, waktu).
- Tambahkan juga pemberitahuan realtime untuk **pembaruan daftar percakapan dan jumlah belum dibaca** agar badge di navigasi dan daftar percakapan ikut berubah tanpa reload (misalnya lewat private channel per pengguna).
- **Batas ukuran pesan Pusher sekitar 10 KB.** Karena itu **jangan pernah mengirim isi foto lewat Pusher**. Event hanya membawa referensi/metadata gambar, sedangkan file disimpan di server (lihat bagian 5).
- Pengiriman pesan tetap melalui **REST API** (simpan ke database, lalu broadcast). Pusher hanya untuk penyampaian realtime ke penerima.

### 3.3 Ketahanan
- Tangani koneksi terputus dan tersambung kembali: saat tersambung ulang, ambil pesan yang terlewat dari API agar tidak ada pesan hilang.
- Cegah pesan ganda dan jaga urutan pesan yang benar.
- Pengirim tidak boleh menerima duplikat pesannya sendiri dari event (gunakan mekanisme pengecualian pengirim atau penggabungan berdasarkan id).

---

## 4. Instruksi Backend

Kamu boleh menambah migrasi, model, relasi, controller, request/validasi, resource/transformer JSON, policy, event, dan route API sesuai kebutuhan. Ikuti konvensi dan pola yang sudah ada di project.

### 4.1 Data
Rancang struktur data yang mencakup minimal:
- **Percakapan**: menghubungkan satu Customer dan satu Mitra (boleh menyertakan konteks layanan asal), menyimpan pesan terakhir, waktu pesan terakhir, dan jumlah belum dibaca untuk masing-masing pihak. Satu pasangan Customer–Mitra tidak boleh punya percakapan ganda yang membingungkan (gunakan aturan keunikan yang jelas dan jelaskan keputusannya di laporan).
- **Pesan**: percakapan, pengirim, **tipe pesan (teks atau gambar)**, isi teks, referensi gambar (jalur penyimpanan relatif, bukan URL publik), waktu terbaca, dan waktu dibuat.
- Tambahkan index pada kolom yang sering diakses (percakapan, pengirim, waktu dibuat, status baca). Hindari query N+1.
- Identitas percakapan di URL atau API publik **tidak boleh memakai id berurutan yang mudah ditebak**. Gunakan pengenal yang tidak bisa ditebak sesuai konvensi project.

### 4.2 Endpoint yang dibutuhkan (nama mengikuti konvensi project)
- Daftar percakapan milik pengguna yang sedang login (Customer atau Mitra), terurut dari yang terbaru, dengan pratinjau pesan terakhir dan jumlah belum dibaca.
- Memulai atau membuka percakapan dengan Mitra tertentu (dipicu dari detail layanan). Bila sudah ada, kembalikan yang ada.
- Daftar pesan dalam satu percakapan dengan **pagination** (muat pesan lama saat gulir ke atas).
- Kirim pesan teks.
- Unggah dan kirim pesan foto.
- Tandai pesan sebagai terbaca.
- Menyajikan file gambar chat secara aman (lihat bagian 5.3).
- Jumlah total pesan belum dibaca untuk badge navigasi.

### 4.3 Otorisasi dan Keamanan
- Gunakan **policy** agar hanya peserta percakapan yang bisa membaca, mengirim, dan melihat gambar. Customer tidak boleh membuka percakapan Customer lain, begitu juga Mitra.
- Validasi semua input. **Bersihkan/escape teks** untuk mencegah XSS. Batasi panjang pesan.
- Terapkan **rate limiting** pada pengiriman pesan dan unggah gambar untuk mencegah spam.
- Karena platform memiliki risiko transaksi di luar aplikasi, tampilkan **pengingat keamanan** di ruang chat (jangan bagikan nomor pribadi, rekening, atau bertransaksi di luar aplikasi). Disarankan juga mendeteksi pola nomor telepon pada teks dan menanganinya dengan peringatan atau penyamaran. Jelaskan keputusan yang diambil di laporan.
- Semua pesan dan gambar **tersimpan permanen di database dan penyimpanan** agar admin bisa meninjau bila ada laporan atau sengketa.

---

## 5. Fitur Lampiran Foto

### 5.1 Aturan Unggah
- Pengguna bisa melampirkan **foto** ke dalam chat. Ukuran **maksimal 2 MB per file**.
- Validasi di **dua sisi**:
  - **Frontend**: cek tipe dan ukuran sebelum diunggah, tampilkan pesan yang jelas bila melanggar.
  - **Backend**: validasi ukuran dan **tipe file sebenarnya (isi file, bukan hanya ekstensi)**. Hanya format gambar yang diizinkan (misalnya JPG, PNG, WebP).
- Unggah memakai **AJAX secara realtime**: tampilkan **pratinjau** sebelum dikirim, **indikator progres**, kemampuan **membatalkan**, serta **coba ulang** bila gagal. Pesan foto muncul di ruang chat tanpa reload halaman, baik di pengirim maupun penerima.

### 5.2 Pemrosesan di Server
Setelah unggahan berhasil dan lolos validasi:
- **Ubah format menjadi `.webp`** sebelum disimpan.
- Beri **nama file acak yang tidak bisa ditebak** (jangan memakai nama asli file pengguna).
- Disarankan **menghapus metadata gambar (EXIF, termasuk lokasi GPS)** demi privasi, dan membatasi dimensi maksimum agar hemat penyimpanan dan cepat dimuat.
- Pastikan ekstensi pemrosesan gambar yang dibutuhkan tersedia di lingkungan server. Bila tidak ada, tangani dengan jelas dan laporkan.

### 5.3 Penyimpanan Aman (Tidak Publik)
- Simpan file di **penyimpanan privat Laravel**, di folder khusus gambar chat di dalam area aset privat. **Jangan simpan di penyimpanan publik** dan jangan membuat tautan simbolik publik untuk file ini. File tidak boleh bisa diakses langsung lewat URL tanpa izin.
- Yang disimpan di database hanyalah **jalur relatif** file, bukan URL publik.
- Gambar disajikan lewat **endpoint khusus yang memeriksa autentikasi dan otorisasi** (hanya peserta percakapan). Berikan header respons yang tepat dan tangani file tidak ditemukan.
- Karena autentikasi memakai token (bukan cookie), tag gambar biasa tidak bisa mengirim token. Pilih satu pendekatan yang aman dan konsisten, misalnya mengambil gambar lewat request terautentikasi lalu menampilkannya sebagai blob, atau memakai **URL bertanda tangan sementara**. Jelaskan alasan pilihan di laporan.
- Tampilkan gambar di chat dengan **placeholder/skeleton saat dimuat**, penanganan gagal muat, dan **tampilan pratinjau layar penuh (lightbox)** saat gambar diklik.

---

## 6. Instruksi Frontend

### 6.1 Prinsip Umum
- Seluruh antarmuka **modern, bersih, dan sesuai `STYLE.md`**.
- Buat halaman chat untuk **area Customer** dan **area Mitra** masing-masing sesuai pola yang ada. Komponen inti chat (daftar percakapan, ruang chat, bubble, input pesan, top bar, penampil gambar) **dibuat global dan reusable** agar dipakai kedua sisi tanpa duplikasi kode.
- Bila area Mitra (login, layout, routing) belum tersedia atau belum lengkap, buat bagian minimal yang dibutuhkan agar chat Mitra bisa berjalan dan diuji, konsisten dengan pola Customer, lalu catat di laporan.
- **Responsif (mobile-first)** dan nyaman di desktop. Sediakan state **loading (skeleton), kosong, dan error** yang rapi.

### 6.2 Tata Letak Bubble Chat
- **Bubble Mitra selalu di sisi kiri** dan **bubble Customer selalu di sisi kanan**, dengan **warna berbeda** untuk masing-masing peran (ambil dari `STYLE.md`).
- Setiap bubble menampilkan **foto profil** pengirim, dengan **avatar cadangan (inisial nama)** bila belum ada foto.
- Tampilkan waktu pesan, status terkirim/terbaca, pemisah tanggal, dan pengelompokan pesan beruntun dari pengirim yang sama agar rapi.
- Bubble foto menampilkan gambar dengan sudut dan proporsi yang rapi, bisa dibuka di lightbox.
- Pastikan kontras warna dan keterbacaan teks tetap baik.

> Catatan keputusan: posisi kiri/kanan ditentukan oleh **peran** (Mitra kiri, Customer kanan), baik dilihat dari sisi Customer maupun sisi Mitra. Pastikan pembeda yang jelas (warna, nama/peran) agar pengguna tidak bingung pesan mana yang miliknya.

### 6.3 Top Bar Ruang Chat
- Menampilkan identitas **lawan bicara**: pada sisi Customer menampilkan **Mitra** (foto, nama, penanda terverifikasi, jenis layanan), dan pada sisi Mitra menampilkan **Customer** (foto dan nama).
- Tombol kembali ke daftar percakapan. Pada sisi Customer, sediakan tautan kembali ke detail layanan terkait.
- Disarankan menampilkan status online/terakhir aktif atau indikator mengetik bila memungkinkan dengan Pusher.

### 6.4 Daftar Percakapan
- Menampilkan foto, nama lawan bicara, pratinjau pesan terakhir (pesan foto ditampilkan sebagai label seperti "Foto"), waktu, dan **badge jumlah belum dibaca**.
- Urut dari yang terbaru dan **ter-update realtime** saat pesan baru masuk.
- Sediakan pencarian sederhana pada daftar percakapan.
- Tambahkan menu **Chat** pada navigasi Customer dan Mitra (bottom bar di mobile, top bar di desktop) lengkap dengan **badge belum dibaca**, mengikuti pola navigasi yang sudah ada.

### 6.5 Ruang Chat
- **Desktop:** tata letak dua panel (daftar percakapan dan ruang chat). **Mobile:** tampilan layar penuh per layar (daftar, lalu ruang chat), dengan input pesan yang tidak tertutup keyboard maupun area aman perangkat.
- Gulir otomatis ke pesan terbaru saat ada pesan baru, tetapi **jangan memaksa gulir** bila pengguna sedang membaca pesan lama (tampilkan tombol "ke pesan terbaru").
- Muat pesan lama dengan **pagination saat gulir ke atas** tanpa lompatan posisi.
- Input pesan: kirim dengan tombol dan tombol Enter, baris baru dengan Shift+Enter, cegah pesan kosong dan pengiriman ganda, serta tombol lampirkan foto.
- Gunakan **pembaruan optimistis** (pesan langsung tampil dengan status mengirim, lalu terkonfirmasi) dan tampilkan status **gagal kirim dengan opsi coba ulang**.
- Tandai pesan terbaca otomatis saat ruang chat terbuka dan pengguna melihatnya.
- Tampilkan pengingat keamanan (lihat 4.3) di ruang chat dengan gaya yang tidak mengganggu.

---

## 7. Data Dummy (Seeder)

Perbarui seeder agar fitur bisa diuji tanpa input manual:
- Gunakan akun **Customer dan Mitra dummy yang sudah ada**, dan tambah bila perlu agar ada beberapa pasangan percakapan.
- Buat beberapa **percakapan** dengan **pesan teks yang realistis** (negosiasi jam kerja, titik lokasi, dsb.), termasuk sebagian yang belum dibaca agar badge terlihat.
- Sertakan beberapa **pesan foto** dummy yang melewati alur penyimpanan yang sama (privat dan berformat WebP). Bila tidak ada akses internet, hasilkan gambar placeholder secara lokal.
- Seeder harus bisa dijalankan berulang tanpa error dan tidak merusak data dummy sebelumnya.
- Catat akun uji (kredensial dummy) di laporan agar mudah dites dengan dua browser/akun sekaligus.

---

## 8. Panduan Pengujian

Uji minimal skenario berikut dengan **dua akun yang login bersamaan** (Customer dan Mitra):
- Pesan teks terkirim dan **muncul realtime** di sisi lawan tanpa reload.
- Unggah foto valid: progres tampil, hasil muncul realtime, **file tersimpan sebagai `.webp` di penyimpanan privat**, dan tidak bisa diakses lewat URL publik atau tanpa login.
- Unggah gagal: file lebih dari 2 MB, file bukan gambar, dan file bereksekusi yang menyamar sebagai gambar.
- Pengguna lain yang **bukan peserta** tidak bisa membuka percakapan, mengikuti channel, maupun mengambil gambar.
- Badge belum dibaca bertambah dan hilang dengan benar.
- Koneksi terputus lalu tersambung kembali: tidak ada pesan hilang atau ganda.
- Tata letak bubble (Mitra kiri, Customer kanan, warna berbeda, foto profil) benar di mobile dan desktop.
- Top bar menampilkan lawan bicara yang benar di kedua sisi.
- Tidak ada error di console browser, log Laravel, dan respons API.

---

## 9. Laporan Akhir — Wajib Membuat `REPORT.md`

Setelah seluruh pengembangan **dan pengujian** selesai, AI Agent **wajib membuat `REPORT.md`** sebagai laporan pekerjaan. Bila `REPORT.md` sudah ada dari tahap sebelumnya, **tambahkan bagian baru untuk tahap chat ini tanpa menghapus isi lama**. Laporan harus jujur, akurat, dan mencerminkan kondisi kode sebenarnya, ditulis dalam Bahasa Indonesia yang jelas.

### 9.1 Isi Minimal
1. **Ringkasan pekerjaan** dan status akhir (selesai, sebagian, atau belum).
2. **Daftar perubahan lengkap**, dipisahkan antara yang **dibuat baru** dan yang **diubah**, untuk migrasi, model, policy, event, controller, request/validasi, resource, route API, seeder, komponen dan halaman frontend, konfigurasi, serta dependensi. Untuk setiap item tulis: nama file, status (baru/diubah), **penjelasan fungsi dan alasannya**, dan untuk file yang diubah, apa yang berubah.
3. **Penjelasan cara kerja** alur pesan teks, alur pesan foto (validasi, konversi WebP, penyimpanan privat, penyajian aman), otorisasi channel Pusher, penanda terbaca, dan badge belum dibaca.
4. **Keputusan desain dan alasan**: aturan keunikan percakapan, pendekatan penyajian gambar privat, penanganan nomor telepon, tata letak bubble, dan asumsi yang diambil.
5. **Kontrak API dan event realtime**: daftar endpoint, contoh parameter dan respons, serta nama channel dan event beserta bentuk datanya.
6. **Konfigurasi yang diperlukan**: variabel lingkungan Pusher yang dipakai (hanya nama variabel, tanpa nilai rahasia), variabel yang ditambahkan atau perlu diisi manual (bila ada), hasil verifikasi koneksi Pusher, ekstensi server yang dibutuhkan, dan langkah menjalankan backend, frontend, dan seeder.
7. **Data dummy dan akun uji.**
8. **Hasil pengujian** untuk setiap skenario di bagian 8.
9. **Kepatuhan terhadap instruksi**: daftar centang yang mencocokkan setiap poin `INSTRUCTURE.md` dengan hasil (selesai/sebagian/tidak) dan catatan.
10. **Keterbatasan, masalah yang diketahui, dan saran tahap berikutnya.**

### 9.2 Aturan Penulisan
- Jangan menyatakan sesuatu "selesai" bila belum benar-benar dibuat dan diuji. Sebutkan terus terang bagian yang gagal atau menyimpang beserta alasannya.
- Gunakan Markdown yang rapi (judul bertingkat, tabel, blok kode).
- **Jangan menyertakan rahasia** (secret Pusher, token, isi `.env`).

---

## 10. Checklist Penerimaan (Harus Lolos Semua)

- [ ] Semua file instruksi (`STYLE.md`, `STRUCTURE.md`, `.agents/`, dll.) dan project yang ada sudah dibaca dan diikuti.
- [ ] Pusher memakai kredensial yang **sudah ada di `.env` backend** (tanpa mengubah atau membuat ulang), cluster `ap1`, secret hanya di backend, dan koneksi sudah diverifikasi berfungsi.
- [ ] Otorisasi private channel bekerja dengan Sanctum.
- [ ] Pesan teks terkirim dan diterima **realtime** antara Customer dan Mitra.
- [ ] Bubble **Mitra di kiri**, **Customer di kanan**, warna berbeda sesuai `STYLE.md`, dan **foto profil** tampil dengan avatar cadangan.
- [ ] **Top bar** menampilkan lawan bicara yang benar di sisi Customer dan sisi Mitra.
- [ ] Lampiran foto maksimal **2 MB**, divalidasi di frontend dan backend, diunggah lewat **AJAX** dengan pratinjau dan progres.
- [ ] Foto berhasil dikonversi ke **`.webp`**, bernama acak, dan disimpan di **penyimpanan privat Laravel** (bukan publik).
- [ ] Foto hanya bisa dilihat peserta percakapan lewat endpoint terautentikasi atau URL bertanda tangan, dan tidak bisa diakses publik.
- [ ] Hanya peserta percakapan yang bisa membaca, mengirim, mengikuti channel, dan melihat gambar.
- [ ] Daftar percakapan, badge belum dibaca, penanda terbaca, dan pagination pesan lama berfungsi.
- [ ] Tampilan responsif di mobile dan desktop, dengan state loading, kosong, dan error yang rapi.
- [ ] Komponen chat bersifat global dan dipakai ulang oleh Customer dan Mitra.
- [ ] Seeder menghasilkan percakapan, pesan teks, dan pesan foto dummy tanpa error.
- [ ] Tidak ada error di console browser, log Laravel, maupun respons API.
- [ ] **`REPORT.md` sudah dibuat/diperbarui**, akurat, dan memuat seluruh poin di bagian 9.