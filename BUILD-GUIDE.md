# BUILD-GUIDE.md
# Panduan Build Frontend dan Salin ke Backend

Dokumen ini menjelaskan cara membangun ulang frontend QIW dan menyalinnya ke folder `backend/public/` agar dapat diakses melalui URL ngrok atau `php artisan serve`.

---

## Prasyarat

- Node.js sudah terinstal (`node -v`)
- Sudah berada di root proyek: `.../kompetisi-lomba/web-app-2026/project/`

---

## Langkah 1 — Setel URL di `.env.local`

File konfigurasi frontend ada di `frontend/.env.local`. Sesuaikan isinya dengan cara akses yang kamu pakai.

### Jika akses via ngrok

Buka file `frontend/.env.local` dan pastikan isinya seperti ini (ganti URL jika domain ngrok berubah):

```env
VITE_BACKEND_URL=https://rugulose-unguiltily-rosendo.ngrok-free.dev
VITE_API_URL=https://rugulose-unguiltily-rosendo.ngrok-free.dev/api
VITE_PUSHER_APP_KEY=de5b4eb4089eb1f6ce1a
VITE_PUSHER_APP_CLUSTER=ap1
```

### Jika akses via localhost (tanpa ngrok)

Ubah dua baris pertama menjadi:

```env
VITE_BACKEND_URL=http://localhost:8000
VITE_API_URL=http://localhost:8000/api
VITE_PUSHER_APP_KEY=de5b4eb4089eb1f6ce1a
VITE_PUSHER_APP_CLUSTER=ap1
```

> **Catatan:** Setiap kali URL ngrok berubah, perbarui dua baris pertama lalu jalankan ulang proses build di bawah.

---

## Langkah 2 — Build Frontend

Masuk ke folder `frontend` dan jalankan perintah build:

```bash
cd frontend
npm run build
```

Proses ini memakan waktu sekitar 10–30 detik. Jika berhasil, outputnya diakhiri dengan baris seperti:

```
✓ built in 10.5s
```

Hasil build tersimpan di folder `frontend/dist/`.

---

## Langkah 3 — Salin Hasil Build ke Backend

Jalankan ketiga perintah berikut dari **root proyek** (direktori yang berisi folder `backend/` dan `frontend/`):

```bash
# Hapus bundle lama
rm -rf backend/public/assets

# Salin folder assets baru
cp -r frontend/dist/assets backend/public/assets

# Salin index.html baru
cp frontend/dist/index.html backend/public/index.html
```

---

## Langkah 4 — Hard Refresh di Browser

Setelah bundle disalin, buka browser dan tekan:

- **Windows/Linux:** `Ctrl + Shift + R`
- **Mac:** `Cmd + Shift + R`

Ini memaksa browser memuat bundle baru, bukan yang tersimpan di cache.

---

## Semua Langkah Sekaligus (Satu Blok)

Jalankan dari **root proyek**:

```bash
cd frontend && npm run build && cd .. && \
rm -rf backend/public/assets && \
cp -r frontend/dist/assets backend/public/assets && \
cp frontend/dist/index.html backend/public/index.html && \
echo "Build selesai. Lakukan hard refresh di browser."
```

---

## Catatan Tambahan

| Kondisi | Yang harus dilakukan |
|---|---|
| URL ngrok berubah | Update `frontend/.env.local`, build ulang, salin ulang |
| Kode frontend diubah (ada fitur baru) | Build ulang, salin ulang |
| Kode backend saja yang diubah | Tidak perlu build ulang |
| Halaman masih blank atau lama | Hard refresh (`Ctrl+Shift+R`) |
| Error "Gagal memuat layanan" setelah build | Periksa URL di `.env.local`, pastikan ngrok aktif |
