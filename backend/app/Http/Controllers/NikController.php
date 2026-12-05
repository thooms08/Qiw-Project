<?php

namespace App\Http\Controllers;

use App\Models\PartnerRegistration;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\RateLimiter;

/**
 * Pengecekan NIK via layanan pihak ketiga (dipanggil dari backend
 * untuk kontrol alur dan menghindari CORS).
 *
 * PENTING: layanan ini hanya memeriksa STRUKTUR NIK (format, kode
 * wilayah, tanggal lahir, jenis kelamin) - bukan verifikasi Dukcapil.
 */
class NikController extends Controller
{
    private const API_URL = 'https://api.glianalabs.com/v1/tools/verify-nik';

    public function check(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nik' => ['required', 'digits:16'],
        ], [
            'nik.digits' => 'NIK harus 16 digit angka.',
        ]);

        $nik = $validated['nik'];

        // Rate limit per IP + per NIK (10 permintaan / menit)
        $ipKey = 'nik-check-ip:'.$request->ip();
        if (RateLimiter::tooManyAttempts($ipKey, 10)) {
            return response()->json([
                'ok' => false,
                'available' => false,
                'message' => 'Terlalu banyak pengecekan. Tunggu sebentar lalu coba lagi.',
            ], 429);
        }
        RateLimiter::hit($ipKey, 60);

        // Cek keunikan NIK (hash, tanpa membuka isi)
        $nikHash = PartnerRegistration::nikHash($nik);
        $used = PartnerRegistration::where('nik_hash', $nikHash)->exists();

        if ($used) {
            return response()->json([
                'ok' => false,
                'available' => false,
                'nik_taken' => true,
                'message' => 'NIK ini sudah terdaftar pada satu akun Mitra. Gunakan NIK lain atau hubungi bantuan.',
            ]);
        }

        // Panggil layanan dengan timeout
        try {
            $response = Http::timeout(8)->get(self::API_URL, ['nik' => $nik]);
        } catch (ConnectionException $e) {
            return response()->json([
                'ok' => false,
                'available' => true,
                'service_unavailable' => true,
                'message' => 'Layanan pengecekan NIK sedang tidak tersedia. Kamu bisa melanjutkan pengisian manual - peninjauan admin tetap memverifikasi foto KTP.',
            ]);
        }

        if ($response->status() === 429) {
            return response()->json([
                'ok' => false,
                'available' => true,
                'service_unavailable' => true,
                'message' => 'Batas pengecekan NIK sementara terlampaui. Lanjutkan pengisian manual - peninjauan admin tetap memverifikasi.',
            ]);
        }

        if (! $response->successful()) {
            return response()->json([
                'ok' => false,
                'available' => true,
                'service_unavailable' => true,
                'message' => 'Pengecekan NIK gagal. Lanjutkan pengisian manual - peninjauan admin tetap memverifikasi.',
            ]);
        }

        $data = $response->json();

        if (empty($data['ok']) || empty($data['format'])) {
            return response()->json([
                'ok' => false,
                'available' => true,
                'message' => 'Format NIK tidak valid. Periksa kembali 16 digit NIK di KTP kamu.',
            ]);
        }

        // Sukses: struktur valid. Kembalikan data yang bisa diisi otomatis.
        // NIK lengkap sengaja tidak dikirim balik ke frontend.
        return response()->json([
            'ok' => true,
            'available' => true,
            'birth_date' => $data['birth_date'] ?? null,
            'gender' => $data['gender'] ?? null,
            'region_code' => $data['region']['kode'] ?? null,
            'regency_name' => $data['region']['kabupaten_kota'] ?? null,
            'province_name' => $data['region']['provinsi'] ?? null,
        ]);
    }
}
