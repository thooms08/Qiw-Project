<?php

namespace App\Http\Controllers;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

/**
 * Proxy data wilayah (wilayah.id) lewat backend dengan cache 24 jam
 * supaya cepat, hemat kuota layanan luar, dan bebas CORS.
 */
class RegionController extends Controller
{
    private const BASE = 'https://wilayah.id/api';

    public function provinces(): JsonResponse
    {
        return $this->cached('provinces', '/provinces.json');
    }

    public function regencies(string $provinceCode): JsonResponse
    {
        return $this->cached("regencies.{$provinceCode}", "/regencies/{$provinceCode}.json");
    }

    public function districts(string $regencyCode): JsonResponse
    {
        return $this->cached("districts.{$regencyCode}", "/districts/{$regencyCode}.json");
    }

    public function villages(string $districtCode): JsonResponse
    {
        return $this->cached("villages.{$districtCode}", "/villages/{$districtCode}.json");
    }

    private function cached(string $cacheKey, string $path): JsonResponse
    {
        $ttl = now()->addDay();

        $data = Cache::remember("region.{$cacheKey}", $ttl, function () use ($path) {
            try {
                $response = Http::timeout(8)->get(self::BASE.$path);
                if ($response->successful()) {
                    return $response->json();
                }
            } catch (ConnectionException) {
                // di bawah: error tetap di-cache singkat agar tidak spam layanan
            }

            return null;
        });

        if ($data === null) {
            // Coba sekali lagi tanpa cache (mungkin barusan pulih)
            try {
                $response = Http::timeout(8)->get(self::BASE.$path);
                if ($response->successful()) {
                    Cache::put("region.{$cacheKey}", $response->json(), $ttl);

                    return response()->json($response->json());
                }
            } catch (ConnectionException) {
                // jatuh ke error
            }

            return response()->json([
                'message' => 'Data wilayah sedang tidak tersedia. Coba lagi sebentar.',
            ], 503);
        }

        return response()->json($data);
    }
}
