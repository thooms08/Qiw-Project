<?php

namespace App\Http\Controllers;

use App\Models\PartnerRegistration;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\RateLimiter;

/**
 * Pengecekan NIK.
 *
 * Penguraian dilakukan LOAKAL di server (tanpa mengirim NIK ke pihak ketiga):
 * 6 digit pertama = provinsi(2) + kabupaten/kota(2) + kecamatan(2),
 * 6 digit berikutnya = tanggal lahir (tanggal +40 untuk perempuan),
 * 4 digit terakhir = nomor urut (tidak bisa diurai).
 *
 * Nama, tempat lahir, kelurahan, dan alamat TIDAK ada di dalam NIK dan tidak
 * tersedia dari layanan publik gratis mana pun — tetap diisi manual dan
 * dicocokkan Admin dengan foto KTP. Antarmuka hanya menyatakan
 * 'format NIK valid', bukan 'terverifikasi'.
 *
 * Layanan eksternal glianalabs dipakai hanya sebagai pemeriksaan tambahan;
 * bila gagal, alur tetap berjalan dengan penguraian lokal.
 */
class NikController extends Controller
{
    public function check(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nik' => ['required', 'digits:16'],
        ], [
            'nik.digits' => 'NIK harus 16 digit angka.',
        ]);

        $nik = $validated['nik'];

        // Rate limit per IP (10 permintaan / menit)
        $ipKey = 'nik-check-ip:'.$request->ip();
        if (RateLimiter::tooManyAttempts($ipKey, 10)) {
            return response()->json([
                'ok' => false,
                'available' => false,
                'message' => 'Terlalu banyak pengecekan. Tunggu sebentar lalu coba lagi.',
            ], 429);
        }
        RateLimiter::hit($ipKey, 60);

        // Keunikan NIK (hash, tanpa membuka isi)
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

        // ---------- Penguraian lokal ----------
        $parsed = $this->parseNikLocally($nik);

        if (! $parsed['format_valid']) {
            return response()->json([
                'ok' => false,
                'available' => true,
                'message' => 'Format NIK tidak valid. Periksa kembali 16 digit NIK di KTP kamu.',
            ]);
        }

        // Cocokkan kode wilayah ke data wilayah (provinsi, kab/kota, kecamatan)
        $region = $this->matchRegion($parsed['province_code'], $parsed['regency_code'], $parsed['district_code']);

        // ---------- Pemeriksaan tambahan via layanan eksternal (opsional) ----------
        $externalOk = null;
        try {
            $response = Http::timeout(5)->get('https://api.glianalabs.com/v1/tools/verify-nik', ['nik' => $nik]);
            if ($response->successful()) {
                $data = $response->json();
                $externalOk = ! empty($data['ok']);
            }
        } catch (ConnectionException) {
            // abaikan — penguraian lokal sudah cukup
        }

        return response()->json([
            'ok' => true,
            'available' => true,
            'message' => 'Format NIK valid.',
            'birth_date' => $parsed['birth_date'],
            'gender' => $parsed['gender'],
            'province_code' => $region['province_code'],
            'province_name' => $region['province_name'],
            'regency_code' => $region['regency_code'],
            'regency_name' => $region['regency_name'],
            'district_code' => $region['district_code'],
            'district_name' => $region['district_name'],
            // Wilayah kosong (pemekaran dsb.) → null, frontend biarkan pilih manual
            'region_matched' => $region['province_name'] !== null,
            'external_check' => $externalOk,
        ]);
    }

    /**
     * Uraikan NIK secara lokal.
     *
     * @return array{format_valid: bool, province_code: ?string, regency_code: ?string, district_code: ?string, birth_date: ?string, gender: ?string}
     */
    private function parseNikLocally(string $nik): array
    {
        $provinceCode = substr($nik, 0, 2);
        $regencyCode = $provinceCode.'.'.substr($nik, 2, 2);
        $districtSeq = substr($nik, 4, 2);
        $districtCode = $regencyCode.'.'.$districtSeq;

        $dd = (int) substr($nik, 6, 2);
        $mm = (int) substr($nik, 8, 2);
        $yy = (int) substr($nik, 10, 2);

        $gender = 'L';
        if ($dd > 40) {
            $dd -= 40;
            $gender = 'P';
        }

        // Validasi tanggal lahir
        if ($dd < 1 || $dd > 31 || $mm < 1 || $mm > 12) {
            return ['format_valid' => false, 'province_code' => null, 'regency_code' => null, 'district_code' => null, 'birth_date' => null, 'gender' => null];
        }

        // Tafsir tahun dua digit: pendaftar harus dewasa (minimal 17 tahun)
        $current2 = (int) now()->format('y');
        $century = ($yy <= $current2) ? 2000 : 1900;
        $year = $century + $yy;
        $age = now()->year - $year;
        if ($age < 17 || $age > 100) {
            return ['format_valid' => false, 'province_code' => null, 'regency_code' => null, 'district_code' => null, 'birth_date' => null, 'gender' => null];
        }

        $birthDate = sprintf('%04d-%02d-%02d', $year, $mm, $dd);

        return [
            'format_valid' => true,
            'province_code' => $provinceCode,
            'regency_code' => $regencyCode,
            'district_code' => $districtCode,
            'birth_date' => $birthDate,
            'gender' => $gender,
        ];
    }

    /**
     * Cocokkan kode wilayah hasil urai NIK ke data wilayah.id.
     *
     * @return array{province_code: ?string, province_name: ?string, regency_code: ?string, regency_name: ?string, district_code: ?string, district_name: ?string}
     */
    private function matchRegion(string $provinceCode, string $regencyCode, string $districtCode): array
    {
        $empty = [
            'province_code' => null, 'province_name' => null,
            'regency_code' => null, 'regency_name' => null,
            'district_code' => null, 'district_name' => null,
        ];

        try {
            $provinces = Cache::remember('region.provinces', now()->addDay(), function () {
                $r = Http::timeout(8)->get('https://wilayah.id/api/provinces.json');

                return $r->successful() ? $r->json() : null;
            });
            if (! is_array($provinces)) {
                return $empty;
            }

            $province = collect($provinces['data'] ?? $provinces)
                ->first(fn ($p) => ($p['code'] ?? null) === $provinceCode);
            if (! $province) {
                return $empty;
            }

            $regencies = Cache::remember("region.regencies.{$provinceCode}", now()->addDay(), function () use ($provinceCode) {
                $r = Http::timeout(8)->get("https://wilayah.id/api/regencies/{$provinceCode}.json");

                return $r->successful() ? $r->json() : null;
            });
            $regency = collect($regencies['data'] ?? [])->first(fn ($g) => ($g['code'] ?? null) === $regencyCode);

            $district = null;
            if ($regency) {
                $districts = Cache::remember("region.districts.{$regencyCode}", now()->addDay(), function () use ($regencyCode) {
                    $r = Http::timeout(8)->get("https://wilayah.id/api/districts/{$regencyCode}.json");

                    return $r->successful() ? $r->json() : null;
                });
                $district = collect($districts['data'] ?? [])->first(fn ($d) => ($d['code'] ?? null) === $districtCode);
            }

            return [
                'province_code' => $province['code'] ?? $provinceCode,
                'province_name' => $province['name'] ?? null,
                'regency_code' => $regency['code'] ?? null,
                'regency_name' => $regency['name'] ?? null,
                'district_code' => $district['code'] ?? null,
                'district_name' => $district['name'] ?? null,
            ];
        } catch (\Throwable) {
            return $empty;
        }
    }
}
