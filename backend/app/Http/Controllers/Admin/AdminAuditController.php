<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminAuditLog;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

/**
 * Halaman jejak audit tindakan Admin (hanya-baca).
 */
class AdminAuditController extends Controller
{
    /**
     * Daftar semua entri audit dengan filter.
     */
    public function index(Request $request): JsonResponse
    {
        Gate::authorize('admin.audit.view');

        $validated = $request->validate([
            'admin_id' => ['nullable', 'integer'],
            'action' => ['nullable', 'string', 'max:80'],
            'target_type' => ['nullable', 'string', 'max:80'],
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date', 'after_or_equal:date_from'],
            'per_page' => ['nullable', 'integer', 'between:1,50'],
        ]);

        $perPage = (int) ($validated['per_page'] ?? 25);

        $query = AdminAuditLog::query()->with(['admin']);

        if (! empty($validated['admin_id'])) {
            $query->where('admin_id', $validated['admin_id']);
        }

        if (! empty($validated['action'])) {
            $query->where('action', 'like', $validated['action'].'%');
        }

        if (! empty($validated['target_type'])) {
            $query->where('target_type', $validated['target_type']);
        }

        if (! empty($validated['date_from'])) {
            $query->whereDate('created_at', '>=', $validated['date_from']);
        }

        if (! empty($validated['date_to'])) {
            $query->whereDate('created_at', '<=', $validated['date_to']);
        }

        $query->latest('id');

        $paginated = $query->paginate($perPage)->withQueryString();

        // Daftar Admin untuk dropdown filter
        /** @var \Illuminate\Database\Eloquent\Collection<int, User> $adminUsers */
        $adminUsers = User::where('role', 'admin')
            ->get(['id', 'name', 'display_name']);
        $admins = $adminUsers->map(fn (User $u): array => ['id' => $u->id, 'name' => $u->displayName()]);

        return response()->json([
            'data' => collect($paginated->items())->map(fn (AdminAuditLog $log): array => $this->formatLog($log))->values(),
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
            ],
            'admins' => $admins,
        ]);
    }

    /**
     * Detail satu entri audit.
     */
    public function show(int $id): JsonResponse
    {
        Gate::authorize('admin.audit.view');

        $log = AdminAuditLog::with('admin')->findOrFail($id);

        return response()->json(['log' => $this->formatLog($log, detail: true)]);
    }

    /**
     * @return array<string, mixed>
     */
    private function formatLog(AdminAuditLog $log, bool $detail = false): array
    {
        $data = [
            'id' => $log->id,
            'admin_name' => $log->admin?->displayName() ?? 'Admin #'.$log->admin_id,
            'action' => $log->action,
            'action_label' => $this->actionLabel($log->action),
            'target_type' => $log->target_type,
            'target_id' => $log->target_id,
            'target_label' => $log->target_label,
            'reason' => $log->reason,
            'created_at' => $log->created_at?->toISOString(),
        ];

        if ($detail) {
            $data['old_values'] = $log->old_values;
            $data['new_values'] = $log->new_values;
            $data['metadata'] = $log->metadata;
            $data['ip_address'] = $log->ip_address;
        }

        return $data;
    }

    private function actionLabel(string $action): string
    {
        return match ($action) {
            'partner_registration.viewed_identity' => 'Lihat identitas pendaftaran Mitra',
            'partner_registration.approved' => 'Setujui pendaftaran Mitra',
            'partner_registration.rejected' => 'Tolak pendaftaran Mitra',
            'additional_proof.viewed' => 'Lihat bukti tambahan',
            'additional_proof.approved' => 'Setujui bukti tambahan',
            'additional_proof.rejected' => 'Tolak bukti tambahan',
            'user.suspended' => 'Tangguhkan akun pengguna',
            'user.unsuspended' => 'Aktifkan kembali akun pengguna',
            'refund.manual_marked_done' => 'Tandai refund manual selesai',
            'setting.updated' => 'Ubah pengaturan sistem',
            default => $action,
        };
    }
}
