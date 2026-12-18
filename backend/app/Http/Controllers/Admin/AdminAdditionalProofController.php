<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdditionalProof;
use App\Models\AdminAuditLog;
use App\Models\UserNotification;
use App\Support\MediaStorage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;

/**
 * Peninjauan bukti & sertifikasi tambahan Mitra oleh Admin.
 */
class AdminAdditionalProofController extends Controller
{
    /**
     * Daftar bukti tambahan dengan filter status.
     */
    public function index(Request $request): JsonResponse
    {
        Gate::authorize('admin.proofs.view');

        $validated = $request->validate([
            'status' => ['nullable', 'in:pending,approved,rejected,all'],
            'kind' => ['nullable', 'in:proof_photo,proof_video,certificate'],
            'q' => ['nullable', 'string', 'max:100'],
            'per_page' => ['nullable', 'integer', 'between:1,50'],
        ]);

        $status = $validated['status'] ?? 'pending';
        $perPage = (int) ($validated['per_page'] ?? 15);

        $query = AdditionalProof::query()->with(['user']);

        if ($status !== 'all') {
            $query->where('review_status', $status);
        }

        if (! empty($validated['kind'])) {
            $query->where('kind', $validated['kind']);
        }

        if (! empty($validated['q'])) {
            $search = trim((string) $validated['q']);
            $query->whereHas('user', fn($q) => $q->where('name', 'like', "%{$search}%"));
        }

        $query->when(
            $status === 'pending',
            fn($q) => $q->oldest('id'),
            fn($q) => $q->latest('id')
        );

        $paginated = $query->paginate($perPage)->withQueryString();

        $counts = [
            'pending' => AdditionalProof::where('review_status', 'pending')->count(),
            'approved' => AdditionalProof::where('review_status', 'approved')->count(),
            'rejected' => AdditionalProof::where('review_status', 'rejected')->count(),
        ];

        return response()->json([
            'data' => collect($paginated->items())->map(fn(AdditionalProof $proof): array => $this->formatProof($proof))->values(),
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
            ],
            'counts' => $counts,
        ]);
    }

    /**
     * Detail satu bukti tambahan beserta URL berkas aman.
     */
    public function show(Request $request, int $id): JsonResponse
    {
        Gate::authorize('admin.proofs.view');

        $proof = AdditionalProof::with(['user'])->findOrFail($id);

        AdminAuditLog::record(
            admin: $request->user(),
            action: 'additional_proof.viewed',
            targetType: 'additional_proof',
            targetId: $proof->id,
            targetLabel: $proof->user?->displayName() . ' — ' . $proof->kind,
            metadata: ['review_status' => $proof->review_status],
            ipAddress: $request->ip(),
        );

        return response()->json(['proof' => $this->formatProof($proof, withFileUrl: true)]);
    }

    /**
     * Sajikan berkas bukti tambahan secara aman (hanya Admin).
     */
    public function serveFile(int $id): Response
    {
        Gate::authorize('admin.proofs.view');

        $proof = AdditionalProof::findOrFail($id);

        if (MediaStorage::isPublicUpload($proof->path)) {
            $publicFile = MediaStorage::resolvePublicFilePath($proof->path);
            if (! $publicFile) {
                abort(404, 'Berkas tidak ditemukan.');
            }

            return response()->file($publicFile, ['Content-Type' => 'image/webp', 'Cache-Control' => 'public, max-age=86400']);
        }

        if (! Storage::disk('local')->exists($proof->path)) {
            abort(404, 'Berkas tidak ditemukan.');
        }

        $contentType = match (true) {
            str_ends_with($proof->path, '.webp') => 'image/webp',
            str_ends_with($proof->path, '.png') => 'image/png',
            str_ends_with($proof->path, '.jpg'), str_ends_with($proof->path, '.jpeg') => 'image/jpeg',
            str_ends_with($proof->path, '.mp4') => 'video/mp4',
            str_ends_with($proof->path, '.webm') => 'video/webm',
            default => $proof->mime ?: 'application/octet-stream',
        };

        return response()->file(
            Storage::disk('local')->path($proof->path),
            ['Content-Type' => $contentType, 'Cache-Control' => 'private, max-age=300']
        );
    }

    /**
     * Setujui bukti tambahan.
     */
    public function approve(Request $request, int $id): JsonResponse
    {
        Gate::authorize('admin.proofs.review');

        $admin = $request->user();

        $result = DB::transaction(function () use ($id, $admin, $request) {
            $proof = AdditionalProof::with('user')
                ->lockForUpdate()
                ->findOrFail($id);

            if ($proof->review_status !== 'pending') {
                return ['error' => 'Bukti ini sudah ditinjau sebelumnya dengan status ' . $proof->review_status . '.', 'code' => 422];
            }

            $proof->update([
                'review_status' => 'approved',
                'reviewed_by' => $admin->id,
                'reviewed_at' => now(),
                'rejection_reason' => null,
            ]);

            AdminAuditLog::record(
                admin: $admin,
                action: 'additional_proof.approved',
                targetType: 'additional_proof',
                targetId: $proof->id,
                targetLabel: $proof->user?->displayName() . ' — ' . $proof->kind,
                oldValues: ['review_status' => 'pending'],
                newValues: ['review_status' => 'approved'],
                ipAddress: $request->ip(),
            );

            if ($proof->user_id) {
                UserNotification::sendTo(
                    userId: $proof->user_id,
                    type: 'proof_approved',
                    title: 'Bukti tambahan disetujui',
                    message: 'Bukti ' . ($proof->title ?? $proof->kind) . ' kamu telah disetujui dan kini tampil di profil publikmu.',
                    data: ['proof_id' => $proof->id, 'kind' => $proof->kind],
                );
            }

            return ['proof' => $proof->fresh()];
        });

        if (isset($result['error'])) {
            return response()->json(['message' => $result['error']], $result['code']);
        }

        return response()->json(['message' => 'Bukti tambahan disetujui.', 'review_status' => 'approved']);
    }

    /**
     * Tolak bukti tambahan dengan alasan wajib.
     */
    public function reject(Request $request, int $id): JsonResponse
    {
        Gate::authorize('admin.proofs.review');

        $validated = $request->validate([
            'reason' => ['required', 'string', 'min:5', 'max:500'],
        ], [
            'reason.required' => 'Alasan penolakan wajib diisi.',
            'reason.min' => 'Alasan penolakan minimal 5 karakter.',
        ]);

        $admin = $request->user();
        $reason = trim($validated['reason']);

        $result = DB::transaction(function () use ($id, $admin, $reason, $request) {
            $proof = AdditionalProof::with('user')
                ->lockForUpdate()
                ->findOrFail($id);

            if ($proof->review_status !== 'pending') {
                return ['error' => 'Bukti ini sudah ditinjau sebelumnya dengan status ' . $proof->review_status . '.', 'code' => 422];
            }

            $proof->update([
                'review_status' => 'rejected',
                'reviewed_by' => $admin->id,
                'reviewed_at' => now(),
                'rejection_reason' => $reason,
            ]);

            AdminAuditLog::record(
                admin: $admin,
                action: 'additional_proof.rejected',
                targetType: 'additional_proof',
                targetId: $proof->id,
                targetLabel: $proof->user?->displayName() . ' — ' . $proof->kind,
                reason: $reason,
                oldValues: ['review_status' => 'pending'],
                newValues: ['review_status' => 'rejected'],
                ipAddress: $request->ip(),
            );

            if ($proof->user_id) {
                UserNotification::sendTo(
                    userId: $proof->user_id,
                    type: 'proof_rejected',
                    title: 'Bukti tambahan belum disetujui',
                    message: 'Bukti ' . ($proof->title ?? $proof->kind) . " kamu belum dapat disetujui. Alasan: {$reason}",
                    data: ['proof_id' => $proof->id, 'kind' => $proof->kind, 'reason' => $reason],
                );
            }

            return ['proof' => $proof->fresh()];
        });

        if (isset($result['error'])) {
            return response()->json(['message' => $result['error']], $result['code']);
        }

        return response()->json(['message' => 'Bukti tambahan ditolak.', 'review_status' => 'rejected']);
    }

    /**
     * @return array<string, mixed>
     */
    private function formatProof(AdditionalProof $proof, bool $withFileUrl = false): array
    {
        $data = [
            'id' => $proof->id,
            'user_id' => $proof->user_id,
            'partner_name' => $proof->user?->displayName(),
            'kind' => $proof->kind,
            'kind_label' => match ($proof->kind) {
                'proof_photo' => 'Foto Bukti',
                'proof_video' => 'Video Bukti',
                'certificate' => 'Sertifikat',
                default => $proof->kind,
            },
            'title' => $proof->title,
            'mime' => $proof->mime,
            'size' => $proof->size,
            'duration_seconds' => $proof->duration_seconds,
            'review_status' => $proof->review_status,
            'rejection_reason' => $proof->rejection_reason,
            'reviewed_at' => $proof->reviewed_at?->toISOString(),
            'created_at' => $proof->created_at?->toISOString(),
        ];

        if ($withFileUrl) {
            $data['file_url'] = route('admin.proofs.file', ['id' => $proof->id], false);
        }

        return $data;
    }
}
