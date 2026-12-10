<?php

namespace App\Http\Controllers;

use App\Models\AppSetting;
use Illuminate\Http\JsonResponse;

class TermsController extends Controller
{
    public function show(): JsonResponse
    {
        return response()->json([
            'version' => AppSetting::get('tos_version', '1.0'),
            'updated_at' => '2026-12-09',
            'sections' => [
                [
                    'title' => 'Layanan Platform QIW',
                    'body' => 'QIW adalah platform perantara yang menghubungkan Customer dengan Mitra penyedia jasa harian. QIW tidak bertanggung jawab atas kualitas pekerjaan secara langsung, namun menyediakan sistem verifikasi Mitra, perlindungan pembayaran, dan mekanisme penyelesaian sengketa.',
                ],
                [
                    'title' => 'Pembayaran dan Uang Muka (DP)',
                    'body' => 'Metode pembayaran Bayar Langsung mewajibkan Customer membayar uang muka (DP) sebesar 40% dari total biaya melalui payment gateway. Sisa 60% dibayar tunai kepada Mitra setelah pekerjaan selesai. Metode Tunai tidak memerlukan DP; Customer membayar lunas kepada Mitra setelah pekerjaan selesai.',
                ],
                [
                    'title' => 'Kebijakan Pembatalan dan Pengembalian Dana',
                    'body' => 'Customer dapat membatalkan pesanan selama status masih Menunggu Pembayaran atau Menunggu Konfirmasi Mitra. Pembatalan setelah Mitra menerima tidak dapat dilakukan. DP yang sudah dibayar akan dikembalikan secara otomatis dalam beberapa hari kerja bila pembatalan diizinkan. Pengembalian dana bergantung pada metode pembayaran yang digunakan.',
                ],
                [
                    'title' => 'Larangan Bertransaksi di Luar Aplikasi',
                    'body' => 'Semua transaksi keuangan wajib dilakukan melalui platform QIW. Dilarang keras melakukan pembayaran, negosiasi harga, atau pemesanan di luar aplikasi. Pelanggaran dapat mengakibatkan penangguhan atau penghapusan akun.',
                ],
                [
                    'title' => 'Kewajiban Foto Bukti Pelaksanaan',
                    'body' => 'Customer wajib memotret minimal 3 foto selama Mitra bekerja menggunakan kamera dalam aplikasi sebagai bukti pelaksanaan. Foto hanya digunakan untuk keperluan verifikasi dan tidak disebarluaskan. Pastikan Mitra bersedia sebelum difoto.',
                ],
                [
                    'title' => 'Batas Waktu Respons Mitra',
                    'body' => 'Mitra memiliki batas waktu untuk menerima atau menolak pesanan setelah diterima. Pesanan yang tidak direspons dalam batas waktu akan otomatis kedaluwarsa dan DP dikembalikan.',
                ],
                [
                    'title' => 'Biaya Tambahan',
                    'body' => 'Biaya tambahan di luar estimasi awal hanya dapat ditambahkan melalui aplikasi dan wajib disetujui Customer sebelum dikerjakan. Mitra tidak diizinkan meminta biaya tambahan di luar aplikasi.',
                ],
                [
                    'title' => 'Privasi dan Keamanan Data',
                    'body' => 'Data pribadi Customer (email, nomor telepon, alamat lengkap) tidak akan diberikan kepada Mitra. Koordinasi dilakukan lewat fitur chat dalam aplikasi. Lokasi detail hanya diberikan kepada Mitra setelah pesanan diterima dan disembunyikan kembali setelah selesai.',
                ],
                [
                    'title' => 'Batasan Tanggung Jawab Platform',
                    'body' => 'QIW bertindak sebagai perantara teknologi. Tanggung jawab atas kualitas, keselamatan, dan hasil pekerjaan sepenuhnya berada pada Mitra. QIW tidak bertanggung jawab atas kerugian yang timbul akibat kelalaian Mitra.',
                ],
                [
                    'title' => 'Sanksi Pelanggaran',
                    'body' => 'Pelanggaran terhadap ketentuan ini dapat mengakibatkan penangguhan sementara atau penghapusan akun permanen. QIW berhak menahan saldo Mitra yang masih terdapat pelanggaran aktif.',
                ],
                [
                    'title' => 'Catatan Hukum',
                    'body' => 'Syarat dan ketentuan ini merupakan rancangan awal yang perlu ditinjau oleh ahli hukum sebelum digunakan dalam operasional nyata. Versi yang berlaku selalu yang terbaru yang tersedia di platform.',
                ],
            ],
        ]);
    }
}
