<?php

namespace App\Http\Controllers\Admin;

use App\Events\UserNotificationCreated;
use App\Http\Controllers\Controller;
use App\Models\AdminAuditLog;
use App\Models\PartnerAddressChangeRequest;
use App\Models\PartnerProfile;
use App\Models\UserNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * Peninjauan pengajuan ubah alamat domisili Mitra oleh Admin (Butir 8).
 * Aman dari klik ganda & kondisi balapan via DB transaction + lockForUpdate.
 */
class AdminAddressChangeController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', PartnerAddressChangeRequest::class);

        $validated = $request->validate([
            'status' => ['nullable', 'in:pending,approved,rejected,cancelled'],
            'q' => ['nullable', 'string', 'max:80'],
            'per_page' => ['nullable', 'integer', 'between:1,50'],
        ]);

        $perPage = (int) ($validated['per_page'] ?? 15);

        $query = PartnerAddressChangeRequest::with(['user.partnerProfile', 'reviewer']);

        if (! empty($validated['status'])) {
            $query->where('status', $validated['status']);
        }

        if (! empty($validated['q'])) {
            $q = trim($validated['q']);
            $query->whereHas('user', function ($u) use ($q) {
                $u->where('name', 'like', "%{$q}%")
                    ->orWhere('display_name', 'like', "%{$q}%")
                    ->orWhere('username', 'like', "%{$q}%");
            });
        }

        $query->orderByRaw("CASE status WHEN 'pending' THEN 0 ELSE 1 END")
            ->latest('id');

        $paginated = $query->paginate($perPage)->withQueryString();

        $counts = PartnerAddressChangeRequest::selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return response()->json([
            'data' => collect($paginated->items())->map(fn (PartnerAddressChangeRequest $r) => $this->format($r))->values(),
            'counts' => [
                'all' => (int) $counts->sum(),
                'pending' => (int) ($counts['pending'] ?? 0),
                'approved' => (int) ($counts['approved'] ?? 0),
                'rejected' => (int) ($counts['rejected'] ?? 0),
                'cancelled' => (int) ($counts['cancelled'] ?? 0),
            ],
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
            ],
        ]);
    }

    public function show(int $id): JsonResponse
    {
        $changeRequest = PartnerAddressChangeRequest::with(['user.partnerProfile', 'reviewer'])->findOrFail($id);
        $this->authorize('view', $changeRequest);

        return response()->json(['request' => $this->format($changeRequest)]);
    }

    public function approve(Request $request, int $id): JsonResponse
    {
        $admin = $request->user();

        $result = DB::transaction(function () use ($id, $admin, $request) {
            $changeRequest = PartnerAddressChangeRequest::with('user')
                ->where('id', $id)
                ->lockForUpdate()
                ->firstOrFail();

            $this->authorize('review', $changeRequest);

            if (! $changeRequest->isPending()) {
                return ['error' => 'Pengajuan ini sudah diproses sebelumnya.', 'code' => 409];
            }

            $profile = PartnerProfile::where('user_id', $changeRequest->user_id)->lockForUpdate()->firstOrFail();

            $oldSnapshot = $changeRequest->oldAddressArray();
            $newSnapshot = $changeRequest->newAddressArray();

            // Perbarui alamat domisili & koordinat Mitra; order yang sedang berjalan TIDAK diubah
            $profile->update([
                'domicile_same_as_ktp' => false,
                'domicile_province_code' => $changeRequest->new_province_code,
                'domicile_province_name' => $changeRequest->new_province_name,
                'domicile_regency_code' => $changeRequest->new_regency_code,
                'domicile_regency_name' => $changeRequest->new_regency_name,
                'domicile_district_code' => $changeRequest->new_district_code,
                'domicile_district_name' => $changeRequest->new_district_name,
                'domicile_village_code' => $changeRequest->new_village_code,
                'domicile_village_name' => $changeRequest->new_village_name,
                'domicile_address_detail' => $changeRequest->new_address_detail,
                'domicile_postal_code' => $changeRequest->new_postal_code,
                'latitude' => $changeRequest->new_latitude,
                'longitude' => $changeRequest->new_longitude,
            ]);

            $changeRequest->update([
                'status' => 'approved',
                'reviewed_by' => $admin->id,
                'reviewed_at' => now(),
                'rejection_reason' => null,
            ]);

            AdminAuditLog::record(
                admin: $admin,
                action: 'partner_address_change.approved',
                targetType: 'partner_address_change_request',
                targetId: $changeRequest->id,
                targetLabel: $changeRequest->user?->displayName(),
                oldValues: $oldSnapshot,
                newValues: $newSnapshot,
                ipAddress: $request->ip(),
            );

            $notification = UserNotification::create([
                'user_id' => $changeRequest->user_id,
                'type' => 'address_change_approved',
                'title' => 'Pengajuan ubah alamat disetujui',
                'message' => 'Alamat domisili baru kamu sudah aktif untuk katalog dan pesanan berikutnya.',
                'data' => ['address_change_request_id' => $changeRequest->id],
            ]);

            return ['request' => $changeRequest->fresh(['user.partnerProfile', 'reviewer']), 'notification' => $notification];
        });

        if (isset($result['error'])) {
            return response()->json(['message' => $result['error']], $result['code']);
        }

        $this->safeBroadcastNotification($result['notification']);

        return response()->json([
            'request' => $this->format($result['request']),
            'message' => 'Pengajuan ubah alamat disetujui dan alamat Mitra telah diperbarui.',
        ]);
    }

    public function reject(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'rejection_reason' => ['required', 'string', 'min:5', 'max:500'],
        ], [
            'rejection_reason.required' => 'Alasan penolakan wajib diisi.',
            'rejection_reason.min' => 'Alasan penolakan minimal 5 karakter.',
        ]);

        $admin = $request->user();

        $result = DB::transaction(function () use ($id, $admin, $request, $validated) {
            $changeRequest = PartnerAddressChangeRequest::with('user')
                ->where('id', $id)
                ->lockForUpdate()
                ->firstOrFail();

            $this->authorize('review', $changeRequest);

            if (! $changeRequest->isPending()) {
                return ['error' => 'Pengajuan ini sudah diproses sebelumnya.', 'code' => 409];
            }

            $reason = trim($validated['rejection_reason']);

            $changeRequest->update([
                'status' => 'rejected',
                'rejection_reason' => $reason,
                'reviewed_by' => $admin->id,
                'reviewed_at' => now(),
            ]);

            AdminAuditLog::record(
                admin: $admin,
                action: 'partner_address_change.rejected',
                targetType: 'partner_address_change_request',
                targetId: $changeRequest->id,
                targetLabel: $changeRequest->user?->displayName(),
                oldValues: ['status' => 'pending'],
                newValues: ['status' => 'rejected', 'rejection_reason' => $reason],
                ipAddress: $request->ip(),
            );

            $notification = UserNotification::create([
                'user_id' => $changeRequest->user_id,
                'type' => 'address_change_rejected',
                'title' => 'Pengajuan ubah alamat ditolak',
                'message' => "Pengajuan ubah alamat domisili kamu ditolak. Alasan: {$reason}",
                'data' => [
                    'address_change_request_id' => $changeRequest->id,
                    'rejection_reason' => $reason,
                ],
            ]);

            return ['request' => $changeRequest->fresh(['user.partnerProfile', 'reviewer']), 'notification' => $notification];
        });

        if (isset($result['error'])) {
            return response()->json(['message' => $result['error']], $result['code']);
        }

        $this->safeBroadcastNotification($result['notification']);

        return response()->json([
            'request' => $this->format($result['request']),
            'message' => 'Pengajuan ubah alamat telah ditolak.',
        ]);
    }

    private function safeBroadcastNotification(UserNotification $notification): void
    {
        try {
            broadcast(new UserNotificationCreated($notification));
        } catch (\Throwable $e) {
            Log::warning('UserNotificationCreated broadcast failed', ['error' => $e->getMessage()]);
        }
    }

    /** @return array<string, mixed> */
    private function format(PartnerAddressChangeRequest $r): array
    {
        return [
            'id' => $r->id,
            'status' => $r->status,
            'partner' => [
                'id' => $r->user?->id,
                'name' => $r->user?->displayName(),
                'username' => $r->user?->username,
                'service_type' => $r->user?->partnerProfile?->service_type,
            ],
            'old_address' => $r->oldAddressArray(),
            'new_address' => $r->newAddressArray(),
            'rejection_reason' => $r->rejection_reason,
            'reviewed_by_name' => $r->reviewer?->displayName(),
            'reviewed_at' => $r->reviewed_at?->toISOString(),
            'cancelled_at' => $r->cancelled_at?->toISOString(),
            'created_at' => $r->created_at?->toISOString(),
        ];
    }
}
