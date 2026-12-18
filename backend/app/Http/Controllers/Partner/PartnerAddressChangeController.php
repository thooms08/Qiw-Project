<?php

namespace App\Http\Controllers\Partner;

use App\Http\Controllers\Controller;
use App\Models\PartnerAddressChangeRequest;
use App\Models\PartnerProfile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Pengajuan ubah alamat domisili Mitra (memerlukan persetujuan Admin — Butir 8).
 * Alamat KTP tetap terkunci dan alamat domisili lama tetap aktif sampai disetujui.
 */
class PartnerAddressChangeController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user()->load('partnerProfile');
        $profile = $user->partnerProfile;

        /** @var \Illuminate\Database\Eloquent\Collection<int, PartnerAddressChangeRequest> $requests */
        $requests = PartnerAddressChangeRequest::where('user_id', $user->id)
            ->latest('id')
            ->limit(10)
            ->get();

        $pending = $requests->first(fn($r) => $r->isPending());
        $latest = $requests->first();

        return response()->json([
            'active_address' => $this->activeDomicileFromProfile($profile),
            'pending_request' => $pending ? $this->format($pending) : null,
            'latest_request' => $latest ? $this->format($latest) : null,
            'history' => $requests->map(fn($r) => $this->format($r))->values(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user()->load('partnerProfile');
        $this->authorize('create', PartnerAddressChangeRequest::class);

        $validated = $request->validate([
            'province_code' => ['required', 'string', 'max:10'],
            'province_name' => ['required', 'string', 'max:100'],
            'regency_code' => ['required', 'string', 'max:10'],
            'regency_name' => ['required', 'string', 'max:100'],
            'district_code' => ['nullable', 'string', 'max:20'],
            'district_name' => ['nullable', 'string', 'max:100'],
            'village_code' => ['nullable', 'string', 'max:20'],
            'village_name' => ['nullable', 'string', 'max:100'],
            'address_detail' => ['required', 'string', 'min:5', 'max:255'],
            'postal_code' => ['nullable', 'string', 'regex:/^\d{5}$/'],
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
        ], [
            'province_code.required' => 'Provinsi wajib dipilih.',
            'regency_code.required' => 'Kabupaten/kota wajib dipilih.',
            'address_detail.required' => 'Alamat detail wajib diisi.',
            'address_detail.min' => 'Alamat detail minimal 5 karakter.',
            'postal_code.regex' => 'Kode pos harus 5 digit angka.',
            'latitude.required' => 'Titik koordinat lokasi wajib ditentukan di peta.',
            'longitude.required' => 'Titik koordinat lokasi wajib ditentukan di peta.',
        ]);

        $result = DB::transaction(function () use ($user, $validated) {
            $profile = PartnerProfile::where('user_id', $user->id)->lockForUpdate()->firstOrFail();

            $hasPending = PartnerAddressChangeRequest::where('user_id', $user->id)
                ->where('status', 'pending')
                ->lockForUpdate()
                ->exists();

            if ($hasPending) {
                return ['error' => 'Kamu sudah memiliki pengajuan ubah alamat yang menunggu persetujuan Admin.', 'code' => 422];
            }

            $old = $this->activeDomicileFromProfile($profile);

            $changeRequest = PartnerAddressChangeRequest::create([
                'user_id' => $user->id,
                'old_province_code' => $old['province_code'],
                'old_province_name' => $old['province_name'],
                'old_regency_code' => $old['regency_code'],
                'old_regency_name' => $old['regency_name'],
                'old_district_code' => $old['district_code'],
                'old_district_name' => $old['district_name'],
                'old_village_code' => $old['village_code'],
                'old_village_name' => $old['village_name'],
                'old_address_detail' => $old['address_detail'],
                'old_postal_code' => $old['postal_code'],
                'old_latitude' => $old['latitude'],
                'old_longitude' => $old['longitude'],

                'new_province_code' => $validated['province_code'],
                'new_province_name' => $validated['province_name'],
                'new_regency_code' => $validated['regency_code'],
                'new_regency_name' => $validated['regency_name'],
                'new_district_code' => $validated['district_code'] ?? null,
                'new_district_name' => $validated['district_name'] ?? null,
                'new_village_code' => $validated['village_code'] ?? null,
                'new_village_name' => $validated['village_name'] ?? null,
                'new_address_detail' => trim($validated['address_detail']),
                'new_postal_code' => $validated['postal_code'] ?? null,
                'new_latitude' => (float) $validated['latitude'],
                'new_longitude' => (float) $validated['longitude'],
                'status' => 'pending',
            ]);

            return ['request' => $changeRequest];
        });

        if (isset($result['error'])) {
            return response()->json(['message' => $result['error']], $result['code']);
        }

        return response()->json([
            'request' => $this->format($result['request']),
            'message' => 'Pengajuan ubah alamat dikirim dan menunggu persetujuan Admin. Alamat lama tetap aktif sampai disetujui.',
        ], 201);
    }

    public function cancel(Request $request, int $id): JsonResponse
    {
        $result = DB::transaction(function () use ($request, $id) {
            $changeRequest = PartnerAddressChangeRequest::where('id', $id)
                ->where('user_id', $request->user()->id)
                ->lockForUpdate()
                ->firstOrFail();

            if (! $changeRequest->isPending()) {
                return ['error' => 'Pengajuan ini sudah diproses atau dibatalkan.', 'code' => 409];
            }

            $this->authorize('cancel', $changeRequest);

            $changeRequest->update([
                'status' => 'cancelled',
                'cancelled_at' => now(),
            ]);

            return ['request' => $changeRequest->fresh()];
        });

        if (isset($result['error'])) {
            return response()->json(['message' => $result['error']], $result['code']);
        }

        return response()->json([
            'request' => $this->format($result['request']),
            'message' => 'Pengajuan ubah alamat berhasil dibatalkan.',
        ]);
    }

    /** @return array<string, mixed> */
    private function activeDomicileFromProfile(?PartnerProfile $profile): array
    {
        if (! $profile) {
            return [
                'province_code' => null,
                'province_name' => null,
                'regency_code' => null,
                'regency_name' => null,
                'district_code' => null,
                'district_name' => null,
                'village_code' => null,
                'village_name' => null,
                'address_detail' => null,
                'postal_code' => null,
                'latitude' => null,
                'longitude' => null,
            ];
        }

        $useKtp = (bool) $profile->domicile_same_as_ktp && empty($profile->domicile_address_detail);

        return [
            'province_code' => $useKtp ? $profile->ktp_province_code : ($profile->domicile_province_code ?: $profile->ktp_province_code),
            'province_name' => $useKtp ? $profile->ktp_province_name : ($profile->domicile_province_name ?: $profile->ktp_province_name),
            'regency_code' => $useKtp ? $profile->ktp_regency_code : ($profile->domicile_regency_code ?: $profile->ktp_regency_code),
            'regency_name' => $useKtp ? $profile->ktp_regency_name : ($profile->domicile_regency_name ?: $profile->ktp_regency_name),
            'district_code' => $useKtp ? $profile->ktp_district_code : ($profile->domicile_district_code ?: $profile->ktp_district_code),
            'district_name' => $useKtp ? $profile->ktp_district_name : ($profile->domicile_district_name ?: $profile->ktp_district_name),
            'village_code' => $useKtp ? $profile->ktp_village_code : ($profile->domicile_village_code ?: $profile->ktp_village_code),
            'village_name' => $useKtp ? $profile->ktp_village_name : ($profile->domicile_village_name ?: $profile->ktp_village_name),
            'address_detail' => $useKtp ? $profile->ktp_address_detail : ($profile->domicile_address_detail ?: $profile->ktp_address_detail),
            'postal_code' => $useKtp ? $profile->ktp_postal_code : ($profile->domicile_postal_code ?: $profile->ktp_postal_code),
            'latitude' => $profile->latitude !== null ? (float) $profile->latitude : null,
            'longitude' => $profile->longitude !== null ? (float) $profile->longitude : null,
        ];
    }

    /** @return array<string, mixed> */
    private function format(PartnerAddressChangeRequest $r): array
    {
        return [
            'id' => $r->id,
            'status' => $r->status,
            'old_address' => $r->oldAddressArray(),
            'new_address' => $r->newAddressArray(),
            'rejection_reason' => $r->rejection_reason,
            'reviewed_at' => $r->reviewed_at?->toISOString(),
            'cancelled_at' => $r->cancelled_at?->toISOString(),
            'created_at' => $r->created_at?->toISOString(),
        ];
    }
}
