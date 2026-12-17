<?php

namespace App\Http\Controllers\Admin;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Models\AdminAuditLog;
use App\Models\Order;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * Kelola pengguna (Customer & Mitra): lihat, tangguhkan, aktifkan kembali.
 * Admin tidak bisa menangguhkan sesama Admin atau dirinya sendiri.
 */
class AdminUserController extends Controller
{
    /**
     * Daftar pengguna (Customer atau Mitra) dengan pencarian dan filter.
     */
    public function index(Request $request): JsonResponse
    {
        Gate::authorize('admin.users.view');

        $validated = $request->validate([
            'role' => ['nullable', 'in:customer,partner'],
            'status' => ['nullable', 'in:active,suspended,all'],
            'q' => ['nullable', 'string', 'max:100'],
            'per_page' => ['nullable', 'integer', 'between:1,50'],
        ]);

        $perPage = (int) ($validated['per_page'] ?? 20);
        $status = $validated['status'] ?? 'all';

        $query = User::query()
            ->whereIn('role', [Role::Customer, Role::Partner])
            ->with(['profile']);

        if (! empty($validated['role'])) {
            $query->where('role', $validated['role']);
        }

        if ($status === 'active') {
            $query->where('is_suspended', false);
        } elseif ($status === 'suspended') {
            $query->where('is_suspended', true);
        }

        if (! empty($validated['q'])) {
            $search = trim((string) $validated['q']);
            $query->where(function ($q) use ($search): void {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('username', 'like', "%{$search}%");
            });
        }

        $query->latest('id');

        $paginated = $query->paginate($perPage)->withQueryString();

        return response()->json([
            'data' => collect($paginated->items())->map(fn (User $user): array => $this->formatUser($user))->values(),
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
            ],
        ]);
    }

    /**
     * Detail ringkas satu pengguna (non-sensitif: nama, status, ringkasan aktivitas).
     */
    public function show(Request $request, int $id): JsonResponse
    {
        Gate::authorize('admin.users.view');

        $user = User::with(['profile'])->findOrFail($id);

        if ($user->role === Role::Admin) {
            return response()->json(['message' => 'Data akun Admin tidak dapat diakses melalui endpoint ini.'], 403);
        }

        $orderCount = Order::where(
            $user->role === Role::Customer ? 'customer_id' : 'partner_id',
            $user->id
        )->count();

        $activeOrderCount = Order::where(
            $user->role === Role::Customer ? 'customer_id' : 'partner_id',
            $user->id
        )->whereIn('status', ['waiting_payment', 'waiting_confirmation', 'on_the_way', 'partner_arrived', 'waiting_duration_approval', 'in_progress'])->count();

        return response()->json([
            'user' => array_merge($this->formatUser($user), [
                'order_count' => $orderCount,
                'active_order_count' => $activeOrderCount,
            ]),
        ]);
    }

    /**
     * Tangguhkan akun pengguna. Alasan wajib. Peringatan bila ada order aktif.
     * Admin tidak bisa menangguhkan Admin lain atau dirinya sendiri.
     */
    public function suspend(Request $request, int $id): JsonResponse
    {
        Gate::authorize('admin.users.manage');

        $validated = $request->validate([
            'reason' => ['required', 'string', 'min:5', 'max:500'],
        ], [
            'reason.required' => 'Alasan penangguhan wajib diisi.',
            'reason.min' => 'Alasan penangguhan minimal 5 karakter.',
        ]);

        $admin = $request->user();
        $reason = trim($validated['reason']);

        if ($id === $admin->id) {
            return response()->json(['message' => 'Tidak dapat menangguhkan akun sendiri.'], 422);
        }

        $result = DB::transaction(function () use ($id, $admin, $reason, $request) {
            $user = User::lockForUpdate()->findOrFail($id);

            if ($user->role === Role::Admin) {
                return ['error' => 'Akun Admin tidak dapat ditangguhkan.', 'code' => 422];
            }

            if ($user->is_suspended) {
                return ['error' => 'Akun ini sudah dalam status ditangguhkan.', 'code' => 422];
            }

            $activeOrderCount = Order::where(
                $user->role === Role::Customer ? 'customer_id' : 'partner_id',
                $user->id
            )->whereIn('status', ['waiting_payment', 'waiting_confirmation', 'on_the_way', 'partner_arrived', 'waiting_duration_approval', 'in_progress'])->count();

            $user->update([
                'is_suspended' => true,
                'suspension_reason' => $reason,
                'suspended_at' => now(),
            ]);

            // Cabut semua token (paksa logout)
            $user->tokens()->delete();

            AdminAuditLog::record(
                admin: $admin,
                action: 'user.suspended',
                targetType: 'user',
                targetId: $user->id,
                targetLabel: $user->displayName().' ('.$user->role->value.')',
                reason: $reason,
                oldValues: ['is_suspended' => false],
                newValues: ['is_suspended' => true, 'suspended_at' => now()->toISOString()],
                ipAddress: $request->ip(),
            );

            return ['user' => $user->fresh(), 'active_order_count' => $activeOrderCount];
        });

        if (isset($result['error'])) {
            return response()->json(['message' => $result['error']], $result['code']);
        }

        return response()->json([
            'message' => 'Akun berhasil ditangguhkan.',
            'is_suspended' => true,
            'active_order_count' => $result['active_order_count'],
            'has_active_orders' => $result['active_order_count'] > 0,
        ]);
    }

    /**
     * Aktifkan kembali akun yang ditangguhkan.
     */
    public function unsuspend(Request $request, int $id): JsonResponse
    {
        Gate::authorize('admin.users.manage');

        $admin = $request->user();

        $result = DB::transaction(function () use ($id, $admin, $request) {
            $user = User::lockForUpdate()->findOrFail($id);

            if ($user->role === Role::Admin) {
                return ['error' => 'Akun Admin tidak dapat dikelola melalui endpoint ini.', 'code' => 422];
            }

            if (! $user->is_suspended) {
                return ['error' => 'Akun ini tidak dalam status ditangguhkan.', 'code' => 422];
            }

            $user->update([
                'is_suspended' => false,
                'suspension_reason' => null,
                'suspended_at' => null,
            ]);

            AdminAuditLog::record(
                admin: $admin,
                action: 'user.unsuspended',
                targetType: 'user',
                targetId: $user->id,
                targetLabel: $user->displayName().' ('.$user->role->value.')',
                oldValues: ['is_suspended' => true],
                newValues: ['is_suspended' => false],
                ipAddress: $request->ip(),
            );

            return ['user' => $user->fresh()];
        });

        if (isset($result['error'])) {
            return response()->json(['message' => $result['error']], $result['code']);
        }

        return response()->json(['message' => 'Akun berhasil diaktifkan kembali.', 'is_suspended' => false]);
    }

    /**
     * @return array<string, mixed>
     */
    private function formatUser(User $user): array
    {
        $profile = $user->profile;

        return [
            'id' => $user->id,
            'name' => $user->displayName(),
            'username' => $user->username,
            'role' => $user->role->value,
            'is_suspended' => (bool) $user->is_suspended,
            'suspension_reason' => $user->suspension_reason,
            'suspended_at' => $user->suspended_at?->toISOString(),
            'created_at' => $user->created_at?->toISOString(),
            // Data profil mitra (bila ada) — tanpa email/telepon
            'partner_verification_status' => $profile?->verification_status,
            'partner_service_type' => $profile?->service_type,
            'partner_service_category' => $profile?->service_category,
            'partner_city' => $profile?->city ?? $profile?->domicile_regency_name ?? $profile?->ktp_regency_name,
            'partner_completed_jobs' => $profile?->completed_jobs,
        ];
    }
}
