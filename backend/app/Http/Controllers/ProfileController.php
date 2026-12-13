<?php

namespace App\Http\Controllers;

use App\Models\PartnerProfile;
use App\Models\ProfileChangeLog;
use App\Models\Review;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

/**
 * Profil pengguna: ambil, perbarui informasi pribadi, alamat domisili,
 * dan data fisik Mitra. Data identitas KTP selalu read-only.
 */
class ProfileController extends Controller
{
    // -------------------------------------------------------------------------
    // Ambil profil
    // -------------------------------------------------------------------------

    public function show(Request $request): JsonResponse
    {
        $user = $request->user()->load('partnerProfile');

        return response()->json([
            'profile' => $this->buildPayload($user),
        ]);
    }

    // -------------------------------------------------------------------------
    // Perbarui informasi pribadi (name, display_name, phone_whatsapp, email)
    // -------------------------------------------------------------------------

    public function updateInfo(Request $request): JsonResponse
    {
        $user = $request->user();

        $rules = [
            'display_name' => ['nullable', 'string', 'max:100',
                'not_regex:/\b(admin|resmi|qiw|support|official)\b/i'],
        ];

        // Email: wajib konfirmasi password
        if ($request->has('email')) {
            $rules['email'] = ['required', 'email', 'max:150', 'unique:users,email,'.$user->id];
            $rules['current_password_for_email'] = ['required', 'current_password'];
        }

        // Nomor WhatsApp
        if ($request->has('phone_whatsapp')) {
            $rules['phone_whatsapp'] = ['nullable', 'string', 'regex:/^(0|62|8)\d{8,14}$/'];
        }

        $validated = $request->validate($rules, [
            'display_name.not_regex' => 'Nama tampilan tidak boleh mengandung kata yang menyesatkan.',
            'phone_whatsapp.regex' => 'Format nomor WhatsApp tidak valid. Contoh: 081234567890',
            'current_password_for_email.current_password' => 'Password saat ini tidak sesuai.',
        ]);

        $changes = [];

        if (isset($validated['display_name'])) {
            $old = $user->display_name;
            $user->display_name = $validated['display_name'];
            $user->name = $validated['display_name'];
            $changes[] = ['field' => 'display_name', 'old' => $old, 'new' => $validated['display_name']];
        }

        if (isset($validated['email'])) {
            $old = $user->email;
            $user->email = $validated['email'];
            $user->email_verified_at = null;
            $changes[] = ['field' => 'email', 'old' => $old, 'new' => $validated['email']];
        }

        if (array_key_exists('phone_whatsapp', $validated)) {
            $normalized = $validated['phone_whatsapp']
                ? User::normalizePhone($validated['phone_whatsapp'])
                : null;

            // Cek keunikan nomor setelah normalisasi
            if ($normalized && User::where('phone_whatsapp', $normalized)->where('id', '!=', $user->id)->exists()) {
                return response()->json([
                    'message' => 'Validasi gagal.',
                    'errors' => ['phone_whatsapp' => ['Nomor WhatsApp ini sudah dipakai akun lain.']],
                ], 422);
            }

            $old = $user->phone_whatsapp;
            $user->phone_whatsapp = $normalized;
            $changes[] = ['field' => 'phone_whatsapp', 'old' => $old, 'new' => $normalized];
        }

        $user->save();

        foreach ($changes as $c) {
            ProfileChangeLog::record($user->id, $c['field'], $c['old'], $c['new'], $request->ip());
        }

        return response()->json([
            'profile' => $this->buildPayload($user->fresh('partnerProfile')),
            'message' => 'Informasi berhasil diperbarui.',
        ]);
    }

    // -------------------------------------------------------------------------
    // Perbarui lokasi Customer (endpoint khusus Customer)
    // -------------------------------------------------------------------------

    public function updateLocation(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user->role->value !== 'customer') {
            return response()->json(['message' => 'Endpoint ini hanya untuk Customer.'], 403);
        }

        $validated = $request->validate([
            'location_province_code' => ['required', 'string', 'max:10'],
            'location_province_name' => ['required', 'string', 'max:100'],
            'location_regency_code' => ['required', 'string', 'max:10'],
            'location_regency_name' => ['required', 'string', 'max:100'],
            'location_district_code' => ['nullable', 'string', 'max:20'],
            'location_district_name' => ['nullable', 'string', 'max:100'],
            'location_village_code' => ['nullable', 'string', 'max:20'],
            'location_village_name' => ['nullable', 'string', 'max:100'],
            'location_address_detail' => ['required', 'string', 'max:500'],
            'location_landmark' => ['nullable', 'string', 'max:255'],
            'location_latitude' => ['required', 'numeric', 'between:-90,90'],
            'location_longitude' => ['required', 'numeric', 'between:-180,180'],
        ]);

        $user->update($validated);

        return response()->json([
            'profile' => $this->buildPayload($user->fresh()),
            'message' => 'Lokasi berhasil diperbarui.',
        ]);
    }

    // -------------------------------------------------------------------------
    // Perbarui alamat domisili Mitra
    // -------------------------------------------------------------------------

    public function updateDomicile(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user->role->value !== 'partner') {
            return response()->json(['message' => 'Hanya Mitra yang bisa mengubah alamat domisili.'], 403);
        }

        $validated = $request->validate([
            'domicile_same_as_ktp' => ['required', 'boolean'],
            'domicile_province_code' => ['required_if:domicile_same_as_ktp,false', 'nullable', 'string', 'max:10'],
            'domicile_province_name' => ['required_if:domicile_same_as_ktp,false', 'nullable', 'string', 'max:100'],
            'domicile_regency_code' => ['required_if:domicile_same_as_ktp,false', 'nullable', 'string', 'max:10'],
            'domicile_regency_name' => ['required_if:domicile_same_as_ktp,false', 'nullable', 'string', 'max:100'],
            'domicile_district_code' => ['nullable', 'string', 'max:20'],
            'domicile_district_name' => ['nullable', 'string', 'max:100'],
            'domicile_village_code' => ['nullable', 'string', 'max:20'],
            'domicile_village_name' => ['nullable', 'string', 'max:100'],
            'domicile_address_detail' => ['required_if:domicile_same_as_ktp,false', 'nullable', 'string', 'max:255'],
            'domicile_postal_code' => ['nullable', 'string', 'max:10'],
        ]);

        $profile = PartnerProfile::firstOrCreate(['user_id' => $user->id]);

        $old = [
            'domicile_province_code' => $profile->domicile_province_code,
            'domicile_address_detail' => $profile->domicile_address_detail,
        ];

        $profile->update($validated);

        // Koordinat tidak diubah otomatis dari alamat teks (geocoding tidak diimplementasikan);
        // latitude/longitude tetap seperti semula untuk fitur pencarian terdekat.

        ProfileChangeLog::record($user->id, 'address', $old, [
            'domicile_province_code' => $validated['domicile_province_code'] ?? null,
            'domicile_address_detail' => $validated['domicile_address_detail'] ?? null,
        ], $request->ip());

        return response()->json([
            'profile' => $this->buildPayload($user->fresh('partnerProfile')),
            'message' => 'Alamat domisili berhasil diperbarui.',
        ]);
    }

    // -------------------------------------------------------------------------
    // Perbarui data fisik Mitra
    // -------------------------------------------------------------------------

    public function updatePhysical(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user->role->value !== 'partner') {
            return response()->json(['message' => 'Hanya Mitra yang bisa mengubah data fisik.'], 403);
        }

        $validated = $request->validate([
            'physical_answers' => ['present', 'array'],
        ]);

        $profile = PartnerProfile::firstOrCreate(['user_id' => $user->id]);
        $profile->update(['physical_answers' => $validated['physical_answers']]);

        ProfileChangeLog::record($user->id, 'physical_data', null, null, $request->ip());

        return response()->json([
            'message' => 'Data fisik berhasil diperbarui.',
        ]);
    }

    // -------------------------------------------------------------------------
    // Data wilayah (proxy + cache) untuk dropdown bertingkat
    // -------------------------------------------------------------------------

    public function regions(Request $request, string $level, string $code = ''): JsonResponse
    {
        $allowed = ['provinces', 'regencies', 'districts', 'villages'];
        if (! in_array($level, $allowed, true)) {
            return response()->json(['message' => 'Level wilayah tidak valid.'], 404);
        }

        $path = match ($level) {
            'provinces' => '/provinces.json',
            'regencies' => "/regencies/{$code}.json",
            'districts' => "/districts/{$code}.json",
            'villages' => "/villages/{$code}.json",
        };

        $cacheKey = "region.{$level}.{$code}";

        $data = Cache::remember($cacheKey, now()->addDay(), function () use ($path) {
            try {
                $response = Http::timeout(8)->get('https://wilayah.id/api'.$path);
                if ($response->successful()) {
                    return $response->json();
                }
            } catch (\Throwable) {
                // fall through
            }

            return null;
        });

        if ($data === null) {
            return response()->json(['message' => 'Data wilayah tidak tersedia saat ini.'], 503);
        }

        return response()->json($data);
    }

    // -------------------------------------------------------------------------
    // Helper: bangun payload profil
    // -------------------------------------------------------------------------

    public function buildPayload(User $user): array
    {
        $isPartner = $user->role->value === 'partner';
        $profile = $isPartner ? $user->partnerProfile : null;

        // NIK: tampilkan 4 digit terakhir saja
        $nikMasked = null;
        if ($profile?->nik_encrypted) {
            $nik = $profile->decryptNik();
            if ($nik) {
                $nikMasked = str_repeat('*', max(0, strlen($nik) - 4)).substr($nik, -4);
            }
        }

        $payload = [
            'id' => $user->id,
            'name' => $user->name,
            'display_name' => $user->display_name ?? $user->name,
            'username' => $user->username,
            'email' => $user->email,
            'role' => $user->role->value,
            'photo_url' => $user->photoUrl(),
            'username_changed_count' => $user->username_changed_count,
            // Nomor WhatsApp: hanya tampilkan ke pemilik
            'phone_whatsapp' => $user->formattedPhone(),
            'phone_whatsapp_raw' => $user->phone_whatsapp,
        ];

        // Lokasi Customer (hanya untuk Customer)
        if (! $isPartner) {
            $payload['location'] = [
                'province_code' => $user->location_province_code,
                'province_name' => $user->location_province_name,
                'regency_code' => $user->location_regency_code,
                'regency_name' => $user->location_regency_name,
                'district_code' => $user->location_district_code,
                'district_name' => $user->location_district_name,
                'village_code' => $user->location_village_code,
                'village_name' => $user->location_village_name,
                'address_detail' => $user->location_address_detail,
                'landmark' => $user->location_landmark,
                'latitude' => $user->location_latitude,
                'longitude' => $user->location_longitude,
                'is_complete' => $user->hasCompleteLocation(),
            ];
        }

        if ($isPartner && $profile) {
            // Agregat rating dari semua layanan mitra
            $services = $user->services()->get(['id', 'rating_avg', 'reviews_count', 'title', 'slug']);
            $totalReviews = $services->sum('reviews_count');
            $ratingAvg = $totalReviews > 0
                ? round($services->sum(fn ($s) => $s->rating_avg * $s->reviews_count) / $totalReviews, 2)
                : 0.0;

            // 5 ulasan terbaru dari semua layanan mitra
            $recentReviews = Review::whereIn('service_id', $services->pluck('id'))
                ->with('user')
                ->latest()
                ->take(5)
                ->get()
                ->map(fn ($r) => [
                    'id' => $r->id,
                    'author' => $r->user?->name ?? 'Pelanggan QIW',
                    'rating' => $r->rating,
                    'comment' => $r->comment,
                    'service_title' => $services->firstWhere('id', $r->service_id)?->title,
                    'date' => $r->created_at->translatedFormat('d M Y'),
                ])
                ->values()
                ->all();

            $payload['partner'] = [
                'verification_status' => $profile->verification_status,
                'service_type' => $profile->service_type,
                'service_category' => $profile->service_category,
                'service_category_risk' => $profile->service_category_risk,
                // Identitas terkunci (read-only)
                'nik_masked' => $nikMasked,
                'legal_name' => $profile->legal_name,
                'birth_date' => $profile->birth_date?->toDateString(),
                'birth_place' => $profile->birth_place,
                'gender' => $profile->gender,
                // Alamat KTP terkunci
                'ktp' => [
                    'province_code' => $profile->ktp_province_code,
                    'province_name' => $profile->ktp_province_name,
                    'regency_code' => $profile->ktp_regency_code,
                    'regency_name' => $profile->ktp_regency_name,
                    'district_name' => $profile->ktp_district_name,
                    'village_name' => $profile->ktp_village_name,
                    'address_detail' => $profile->ktp_address_detail,
                    'postal_code' => $profile->ktp_postal_code,
                ],
                // Alamat domisili (editable)
                'domicile_same_as_ktp' => $profile->domicile_same_as_ktp,
                'domicile' => [
                    'province_code' => $profile->domicile_province_code,
                    'province_name' => $profile->domicile_province_name,
                    'regency_code' => $profile->domicile_regency_code,
                    'regency_name' => $profile->domicile_regency_name,
                    'district_code' => $profile->domicile_district_code,
                    'district_name' => $profile->domicile_district_name,
                    'village_code' => $profile->domicile_village_code,
                    'village_name' => $profile->domicile_village_name,
                    'address_detail' => $profile->domicile_address_detail,
                    'postal_code' => $profile->domicile_postal_code,
                ],
                'physical_answers' => $profile->physical_answers,
                'city' => $profile->city ?? $profile->domicile_regency_name,
                'experience_years' => $profile->experience_years,
                'completed_jobs' => $profile->completed_jobs,
                // Rating dan ulasan
                'rating_avg' => $ratingAvg,
                'reviews_count' => $totalReviews,
                'recent_reviews' => $recentReviews,
            ];
        }

        return $payload;
    }
}
