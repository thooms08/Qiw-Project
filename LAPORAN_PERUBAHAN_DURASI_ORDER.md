# Laporan Perubahan Alur Durasi Pesanan

## Ringkasan

Durasi dan tarif awal pesanan sekarang mengikuti konfigurasi Mitra. Customer tidak lagi memilih satuan atau durasi di halaman detail dan checkout. Setelah Mitra tiba dan Customer mengonfirmasi keberadaannya, Mitra dapat memulai dengan durasi awal atau meminta tambahan durasi. Biaya tambahan baru berlaku setelah disetujui Customer.

## Alur yang diterapkan

1. **Harga awal:** backend mengambil satuan, tarif, dan durasi awal dari layanan Mitra (`price_unit`, `price_amount`, dan `min_duration`). Quote dan pembuatan order menolak payload Customer yang mencoba mengirim `duration` atau `price_unit`.
2. **DP:** DP 40% dihitung dari total awal. Nilai DP yang sudah dibayar tidak berubah ketika ada tambahan durasi.
3. **Permintaan tambahan:** setelah Mitra tiba dan Customer menekan konfirmasi lokasi, Mitra memilih durasi awal atau mengirim permintaan tambahan. Permintaan berisi tambahan waktu, tambahan biaya berdasarkan snapshot tarif order, total baru, dan sisa pembayaran.
4. **Menunggu keputusan:** order berpindah ke `waiting_duration_approval`. Tombol mulai pekerjaan tidak tersedia dan endpoint mulai kerja menolak permintaan sampai Customer mengambil keputusan. Customer mendapat notifikasi dan dapat melihat rincian serta menyetujui atau menolak.
5. **Disetujui:** total, durasi, sisa tunai, komisi, dan nilai bersih Mitra dihitung ulang. DP awal tetap. Status langsung berubah ke `in_progress` dan tenggat foto mulai berjalan.
6. **Ditolak atau tidak dijawab:** harga dan durasi awal tetap. Jika tidak ada keputusan selama **5 menit**, permintaan otomatis dianggap tidak disetujui dan Mitra dapat memulai dengan durasi awal. Durasi batas waktu dapat diubah melalui app setting `duration_approval_timeout_minutes`; nilai bawaan adalah 5.

Permintaan tambahan pada implementasi ini diajukan saat Mitra sudah tiba dan sebelum pekerjaan dimulai.

## Perubahan backend

- [OrderController.php](./backend/app/Http/Controllers/OrderController.php): quote dan checkout memakai konfigurasi layanan Mitra; menolak input durasi/satuan dari Customer; menyediakan aksi setuju/tolak, langsung memulai pekerjaan saat disetujui, serta menyiapkan tenggat bukti foto.
- [PartnerOrderController.php](./backend/app/Http/Controllers/PartnerOrderController.php): menambahkan pengajuan durasi tambahan, membatasi pengajuan sampai lokasi dikonfirmasi, mencegah pekerjaan dimulai sebelum keputusan Customer, serta memastikan konfirmasi selesai hanya dapat dilakukan setelah Customer mengunggah minimal tiga foto dan Mitra mengunggah foto konfirmasi.
- [OrderStateService.php](./backend/app/Services/OrderStateService.php): menambahkan transisi ke status menunggu keputusan dan kembali ke status Mitra tiba.
- [OrderDurationChangeService.php](./backend/app/Services/OrderDurationChangeService.php) dan [ExpireOrderDurationChangeRequestJob.php](./backend/app/Jobs/ExpireOrderDurationChangeRequestJob.php): memproses kedaluwarsa secara idempoten, mengembalikan order ke durasi awal, serta mengirim notifikasi.
- [Order.php](./backend/app/Models/Order.php): menambahkan relasi permintaan perubahan durasi, status aktif baru, dan tipe angka tarif.
- [OrderDurationChangeRequest.php](./backend/app/Models/OrderDurationChangeRequest.php): model penyimpanan permintaan dan snapshot biaya.
- [AutoCancelNoShowOrderJob.php](./backend/app/Jobs/AutoCancelNoShowOrderJob.php): mencegah auto-cancel no-show setelah Customer mengonfirmasi keberadaannya.
- [api.php](./backend/routes/api.php): menambahkan endpoint Mitra mengajukan tambahan dan Customer merespons.
- [PartnerServiceController.php](./backend/app/Http/Controllers/Partner/PartnerServiceController.php) dan [ServicesPage.jsx](./frontend/src/partner/pages/ServicesPage.jsx): menjelaskan bahwa durasi layanan yang diatur Mitra adalah durasi awal pengerjaan.
- [AdminOrderController.php](./backend/app/Http/Controllers/Admin/AdminOrderController.php), [AdminDashboardController.php](./backend/app/Http/Controllers/Admin/AdminDashboardController.php), [AdminUserController.php](./backend/app/Http/Controllers/Admin/AdminUserController.php): memasukkan status baru ke daftar dan hitungan pesanan aktif.
- [2026_12_17_040000_add_order_duration_change_approval.php](./backend/database/migrations/2026_12_17_040000_add_order_duration_change_approval.php): membuat tabel permintaan, indeks dan foreign key, serta menambahkan status baru ke ENUM MySQL. **Migrasi sudah diterapkan ke database MySQL aktif (`qiw_db`)** dan tabel/status telah diverifikasi.
- [2026_12_09_081119_create_orders_table.php](./backend/database/migrations/2026_12_09_081119_create_orders_table.php): memastikan status order baru tersedia pada instalasi/test database baru.

## Perubahan frontend

- [ServiceDetailPage.jsx](./frontend/src/customer/pages/ServiceDetailPage.jsx): menghapus pilihan satuan dan pengubah durasi; menampilkan tarif dan durasi awal dari Mitra serta kebijakan biaya tambahan.
- [OrderCheckoutPage.jsx](./frontend/src/features/orders/pages/OrderCheckoutPage.jsx) dan [PriceSummary.jsx](./frontend/src/features/orders/components/PriceSummary.jsx): menghapus kontrol durasi Customer dan menampilkan rincian berdasarkan quote backend.
- [CustomerOrderDetailPage.jsx](./frontend/src/features/orders/pages/CustomerOrderDetailPage.jsx): menampilkan rincian tambahan, total/sisa baru, batas waktu, serta tombol setuju/tolak; halaman Customer dan Mitra memperbarui detail saat menerima event status order realtime.
- [PartnerOrderDetailPage.jsx](./frontend/src/features/orders/pages/PartnerOrderDetailPage.jsx): tombol **Mulai pekerjaan** membuka modal pilihan eksplisit antara durasi awal atau pengajuan tambahan kepada Customer; permintaan tambahan menahan pekerjaan sampai Customer merespons. Konfirmasi selesai menunggu bukti foto dari kedua pihak.
- [api.js](./frontend/src/features/orders/api.js) dan [useOrderRealtime.js](./frontend/src/hooks/useOrderRealtime.js): mengirim keputusan Customer dan menyinkronkan halaman detail kedua pihak melalui private channel order.
- [OrderStatusBadge.jsx](./frontend/src/features/orders/components/OrderStatusBadge.jsx) dan [NotificationBell.jsx](./frontend/src/components/ui/NotificationBell.jsx): menambahkan label status baru.
- Bundle frontend dibangun dan disalin dari `frontend/dist/` ke `backend/public/`.

## Pengujian dan verifikasi

- `php artisan test --filter='OrderCheckoutAndXenditTest|OrderDurationApprovalTest'`: **17 tes lulus, 106 assertion**. Cakupan termasuk harga awal dari konfigurasi Mitra, manipulasi durasi Customer, approval/rejection/timeout, perhitungan DP dan sisa tunai, serta blokir mulai kerja.
- `npm run build`: berhasil. Vite masih memberi peringatan bahwa bundle utama melebihi 500 kB.
- Pemeriksaan ESLint pada berkas frontend yang disentuh: tidak ada error setelah menonaktifkan aturan hook yang sudah bermasalah pada kode lama; tersisa satu peringatan lama tentang directive ESLint yang tidak terpakai.
- Pemeriksaan Pint untuk berkas backend baru dan tes baru lulus.
- `git diff --check`: lulus.
- Migrasi MySQL diverifikasi berstatus `Ran`; tabel baru menggunakan InnoDB dan ENUM `orders.status` memuat `waiting_duration_approval`.
