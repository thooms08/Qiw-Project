<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminAuditLog;
use App\Models\PartnerProfile;
use App\Models\PartnerRegistration;
use App\Models\PhysicalQuestion;
use App\Models\RegistrationFile;
use App\Models\User;
use App\Models\UserNotification;
use App\Support\MediaStorage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

/**
 * Verifikasi pendaftaran Mitra oleh Admin.
 */
class AdminRegistrationController extends Controller
{
    private const REQUIREMENTS = [
        'low' => ['proof_photo' => 3, 'certificate' => 0],
        'medium' => ['proof_photo' => 4, 'certificate' => 1],
        'high' => ['proof_photo' => 5, 'certificate' => 2],
    ];

    /**
     * Daftar pendaftaran Mitra (NIK disamarkan, tanpa email/telepon).
     */
    public function index(Request $request): JsonResponse
    {
        Gate::authorize('admin.registrations.view');

        $validated = $request->validate([
            'status' => ['nullable', 'in:pending,approved,rejected,all'],
            'risk_level' => ['nullable', 'in:low,medium,high'],
            'q' => ['nullable', 'string', 'max:100'],
            'per_page' => ['nullable', 'integer', 'between:1,50'],
        ]);

        $status = $validated['status'] ?? 'pending';
        $perPage = (int) ($validated['per_page'] ?? 15);

        $query = PartnerRegistration::query()
            ->where('status', '!=', 'draft')
            ->with(['serviceType.category', 'files']);

        if ($status !== 'all') {
            $query->where('status', $status);
        }

        if (! empty($validated['risk_level'])) {
            $riskLevel = $validated['risk_level'];
            $query->whereHas('serviceType.category', fn($q) => $q->where('risk_level', $riskLevel));
        }

        if (! empty($validated['q'])) {
            $search = trim((string) $validated['q']);
            $query->where('full_name', 'like', "%{$search}%");
        }

        // Terlama dulu untuk yang menunggu; terbaru dulu untuk yang sudah ditinjau
        if ($status === 'pending') {
            $query->orderBy('submitted_at')->orderBy('id');
        } else {
            $query->orderByDesc('submitted_at')->orderByDesc('id');
        }

        $paginated = $query->paginate($perPage)->withQueryString();

        $counts = [
            'pending' => PartnerRegistration::where('status', 'pending')->count(),
            'approved' => PartnerRegistration::where('status', 'approved')->count(),
            'rejected' => PartnerRegistration::where('status', 'rejected')->count(),
        ];

        return response()->json([
            'data' => collect($paginated->items())->map(fn(PartnerRegistration $reg): array => [
                'id' => $reg->id,
                'user_id' => $reg->user_id,
                'full_name' => $reg->full_name,
                'nik_masked' => $this->maskNik($reg),
                'status' => $reg->status,
                'service_type' => $reg->serviceType ? [
                    'id' => $reg->serviceType->id,
                    'name' => $reg->serviceType->name,
                    'category_name' => $reg->serviceType->category?->name,
                    'risk_level' => $reg->serviceType->category?->risk_level,
                    'risk_label' => $this->tierLabel($reg->serviceType->category?->risk_level),
                ] : null,
                'checklist_met' => $this->buildChecklist($reg)['all_met'],
                'submitted_at' => $reg->submitted_at?->toISOString(),
                'reviewed_at' => $reg->reviewed_at?->toISOString(),
                'rejection_reason' => $reg->rejection_reason,
            ])->values(),
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
            ],
            'counts' => $counts,
        ]);
    }

    public function proofFiles(Request $request): JsonResponse
    {
        Gate::authorize('admin.registrations.view');

        $validated = $request->validate([
            'kind' => ['nullable', 'in:proof_photo,proof_video,certificate'],
            'q' => ['nullable', 'string', 'max:100'],
            'per_page' => ['nullable', 'integer', 'between:1,50'],
        ]);

        $query = RegistrationFile::query()
            ->with(['registration.user'])
            ->whereIn('kind', ['proof_photo', 'proof_video', 'certificate'])
            ->whereHas('registration', fn($q) => $q->where('status', 'approved'));

        if (! empty($validated['kind'])) {
            $query->where('kind', $validated['kind']);
        }

        if (! empty($validated['q'])) {
            $search = trim((string) $validated['q']);
            $query->whereHas(
                'registration',
                fn($q) => $q->where('status', 'approved')->where('full_name', 'like', "%{$search}%")
            );
        }

        $paginated = $query->latest('id')
            ->paginate((int) ($validated['per_page'] ?? 15))
            ->withQueryString();

        return response()->json([
            'data' => collect($paginated->items())->map(fn(RegistrationFile $file): array => [
                'id' => $file->id,
                'registration_id' => $file->registration_id,
                'partner_name' => $file->registration?->full_name ?? $file->registration?->user?->displayName(),
                'kind' => $file->kind,
                'mime' => $file->mime,
                'size' => $file->size,
                'duration_seconds' => $file->duration_seconds,
                'review_status' => 'approved',
                'created_at' => $file->created_at?->toISOString(),
                'file_url' => route('admin.registrations.file', [
                    'id' => $file->registration_id,
                    'fileId' => $file->id,
                ], false),
            ])->values(),
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
            ],
        ]);
    }

    /**
     * Detail pendaftaran Mitra lengkap (NIK utuh + checklist + berkas).
     * Mencatat ke jejak audit bahwa Admin membuka data identitas.
     */
    public function show(Request $request, int $id): JsonResponse
    {
        Gate::authorize('admin.registrations.view');

        $registration = PartnerRegistration::with(['serviceType.category', 'files', 'user'])
            ->where('status', '!=', 'draft')
            ->findOrFail($id);

        $reviewerName = null;
        if ($registration->reviewed_by) {
            $reviewer = User::find($registration->reviewed_by);
            $reviewerName = $reviewer?->displayName();
        }

        AdminAuditLog::record(
            admin: $request->user(),
            action: 'partner_registration.viewed_identity',
            targetType: 'partner_registration',
            targetId: $registration->id,
            targetLabel: $registration->full_name,
            metadata: ['status' => $registration->status],
            ipAddress: $request->ip(),
        );

        $nikFull = $this->safeDecryptNik($registration);
        $checklist = $this->buildChecklist($registration);
        $questions = $registration->service_type_id
            ? PhysicalQuestion::where('service_type_id', $registration->service_type_id)
            ->orderBy('sort_order')
            ->get()
            ->keyBy('key')
            : collect();

        $physicalFormatted = [];
        foreach (($registration->physical_answers ?? []) as $key => $answer) {
            $q = $questions->get($key);
            $physicalFormatted[] = [
                'key' => $key,
                'label' => $q?->label ?? ucfirst(str_replace('_', ' ', (string) $key)),
                'answer' => $answer,
                'unit' => $q?->unit,
            ];
        }

        return response()->json([
            'registration' => [
                'id' => $registration->id,
                'user_id' => $registration->user_id,
                'status' => $registration->status,
                'full_name' => $registration->full_name,
                'nik' => $nikFull,
                'nik_masked' => $this->maskNik($registration),
                'birth_place' => $registration->birth_place,
                'birth_date' => $registration->birth_date?->toDateString(),
                'gender' => $registration->gender,
                'ktp' => [
                    'province_name' => $registration->ktp_province_name,
                    'regency_name' => $registration->ktp_regency_name,
                    'district_name' => $registration->ktp_district_name,
                    'village_name' => $registration->ktp_village_name,
                    'address_detail' => $registration->ktp_address_detail,
                    'postal_code' => $registration->ktp_postal_code,
                ],
                'domicile_same_as_ktp' => $registration->domicile_same_as_ktp,
                'domicile' => [
                    'province_name' => $registration->domicile_province_name,
                    'regency_name' => $registration->domicile_regency_name,
                    'district_name' => $registration->domicile_district_name,
                    'village_name' => $registration->domicile_village_name,
                    'address_detail' => $registration->domicile_address_detail,
                    'postal_code' => $registration->domicile_postal_code,
                ],
                'service_type' => $registration->serviceType ? [
                    'id' => $registration->serviceType->id,
                    'name' => $registration->serviceType->name,
                    'category_name' => $registration->serviceType->category?->name,
                    'risk_level' => $registration->serviceType->category?->risk_level,
                    'risk_label' => $this->tierLabel($registration->serviceType->category?->risk_level),
                ] : null,
                'physical_answers' => $physicalFormatted,
                'checklist' => $checklist,
                'files' => $registration->files->map(fn(RegistrationFile $file): array => [
                    'id' => $file->id,
                    'kind' => $file->kind,
                    'mime' => $file->mime,
                    'size' => $file->size,
                    'duration_seconds' => $file->duration_seconds,
                    'file_url' => route('admin.registrations.file', [
                        'id' => $registration->id,
                        'fileId' => $file->id,
                    ], false),
                ])->values(),
                'submitted_at' => $registration->submitted_at?->toISOString(),
                'reviewed_at' => $registration->reviewed_at?->toISOString(),
                'reviewed_by_name' => $reviewerName,
                'rejection_reason' => $registration->rejection_reason,
            ],
        ]);
    }

    /**
     * Sajikan berkas pendaftaran Mitra secara aman (hanya Admin terautentikasi).
     */
    public function serveFile(int $id, int $fileId): Response
    {
        Gate::authorize('admin.registrations.view');

        $file = RegistrationFile::where('id', $fileId)
            ->where('registration_id', $id)
            ->firstOrFail();

        if (MediaStorage::isPublicUpload($file->path)) {
            $publicFile = MediaStorage::resolvePublicFilePath($file->path);
            if (! $publicFile) {
                abort(404, 'Berkas tidak ditemukan.');
            }

            return response()->file($publicFile, ['Content-Type' => 'image/webp', 'Cache-Control' => 'public, max-age=86400']);
        }

        if (! Storage::disk('local')->exists($file->path)) {
            abort(404, 'Berkas tidak ditemukan.');
        }

        $contentType = match (true) {
            $file->mime === 'application/pdf' || str_ends_with($file->path, '.pdf') => 'application/pdf',
            str_ends_with($file->path, '.webp') => 'image/webp',
            str_ends_with($file->path, '.png') => 'image/png',
            str_ends_with($file->path, '.jpg'), str_ends_with($file->path, '.jpeg') => 'image/jpeg',
            str_ends_with($file->path, '.mp4') => 'video/mp4',
            str_ends_with($file->path, '.webm') => 'video/webm',
            default => $file->mime ?: 'application/octet-stream',
        };

        return response()->file(
            Storage::disk('local')->path($file->path),
            ['Content-Type' => $contentType, 'Cache-Control' => 'private, max-age=300']
        );
    }

    /**
     * Setujui pendaftaran Mitra.
     */
    public function approve(Request $request, int $id): JsonResponse
    {
        Gate::authorize('admin.registrations.review');

        $admin = $request->user();

        $result = DB::transaction(function () use ($id, $admin, $request) {
            $registration = PartnerRegistration::with(['serviceType.category', 'files', 'user'])
                ->where('id', $id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($registration->status !== 'pending') {
                return ['error' => 'Pendaftaran ini sudah ditinjau sebelumnya dengan status ' . $registration->status . '.', 'status' => 422];
            }

            $checklist = $this->buildChecklist($registration);
            if (! $checklist['all_met']) {
                return ['error' => 'Persyaratan berkas atau identitas belum memenuhi syarat minimum tingkat.', 'status' => 422];
            }

            $oldStatus = $registration->status;

            $registration->update([
                'status' => 'approved',
                'reviewed_by' => $admin->id,
                'reviewed_at' => now(),
                'rejection_reason' => null,
            ]);

            $ktpFile = $registration->files->firstWhere('kind', 'ktp');
            $selfieFile = $registration->files->firstWhere('kind', 'selfie');

            $city = $registration->domicile_same_as_ktp
                ? ($registration->ktp_regency_name ?? $registration->domicile_regency_name)
                : ($registration->domicile_regency_name ?? $registration->ktp_regency_name);

            $address = $registration->domicile_same_as_ktp
                ? $registration->ktp_address_detail
                : ($registration->domicile_address_detail ?? $registration->ktp_address_detail);

            $profile = PartnerProfile::updateOrCreate(
                ['user_id' => $registration->user_id],
                [
                    'verification_status' => 'verified',
                    'verified_at' => now(),
                    'rejection_reason' => null,
                    'legal_name' => $registration->full_name,
                    'nik_encrypted' => $registration->nik_encrypted,
                    'nik_hash' => $registration->nik_hash,
                    'birth_place' => $registration->birth_place,
                    'birth_date' => $registration->birth_date,
                    'gender' => $registration->gender,
                    'ktp_province_code' => $registration->ktp_province_code,
                    'ktp_province_name' => $registration->ktp_province_name,
                    'ktp_regency_code' => $registration->ktp_regency_code,
                    'ktp_regency_name' => $registration->ktp_regency_name,
                    'ktp_district_code' => $registration->ktp_district_code,
                    'ktp_district_name' => $registration->ktp_district_name,
                    'ktp_village_code' => $registration->ktp_village_code,
                    'ktp_village_name' => $registration->ktp_village_name,
                    'ktp_address_detail' => $registration->ktp_address_detail,
                    'ktp_postal_code' => $registration->ktp_postal_code,
                    'domicile_same_as_ktp' => $registration->domicile_same_as_ktp,
                    'domicile_province_code' => $registration->domicile_province_code,
                    'domicile_province_name' => $registration->domicile_province_name,
                    'domicile_regency_code' => $registration->domicile_regency_code,
                    'domicile_regency_name' => $registration->domicile_regency_name,
                    'domicile_district_code' => $registration->domicile_district_code,
                    'domicile_district_name' => $registration->domicile_district_name,
                    'domicile_village_code' => $registration->domicile_village_code,
                    'domicile_village_name' => $registration->domicile_village_name,
                    'domicile_address_detail' => $registration->domicile_address_detail,
                    'domicile_postal_code' => $registration->domicile_postal_code,
                    'address' => $address,
                    'city' => $city,
                    'latitude' => $registration->latitude,
                    'longitude' => $registration->longitude,
                    'physical_answers' => $registration->physical_answers,
                    'experience_years' => (int) ($registration->physical_answers['experience_years'] ?? 0),
                    'service_type' => $registration->serviceType?->name,
                    'service_category' => $registration->serviceType?->category?->name,
                    'service_category_risk' => $registration->serviceType?->category?->risk_level,
                    'ktp_photo_path' => $ktpFile?->path,
                    'selfie_photo_path' => $selfieFile?->path,
                ]
            );

            $user = $registration->user;
            if ($user) {
                $userUpdates = [
                    'name' => $registration->full_name,
                    'display_name' => $user->display_name ?: $registration->full_name,
                ];
                if (! $user->photo_path && $selfieFile && Storage::disk('local')->exists($selfieFile->path)) {
                    $profilePhotoPath = MediaStorage::copyPrivate($selfieFile->path, 'profiles');
                    if ($profilePhotoPath) {
                        $userUpdates['photo_path'] = $profilePhotoPath;
                    }
                }

                $user->update($userUpdates);
            }

            AdminAuditLog::record(
                admin: $admin,
                action: 'partner_registration.approved',
                targetType: 'partner_registration',
                targetId: $registration->id,
                targetLabel: $registration->full_name,
                oldValues: ['status' => $oldStatus],
                newValues: ['status' => 'approved', 'verification_status' => $profile->verification_status],
                ipAddress: $request->ip(),
            );

            UserNotification::sendTo(
                userId: $registration->user_id,
                type: 'registration_approved',
                title: 'Pendaftaran Mitra disetujui',
                message: 'Selamat! Akun Mitra kamu sudah disetujui. Sekarang kamu dapat tampil di katalog dan menerima pesanan.',
                data: ['registration_id' => $registration->id],
            );

            return ['registration' => $registration->fresh()];
        });

        if (isset($result['error'])) {
            return response()->json(['message' => $result['error']], $result['status']);
        }

        return response()->json([
            'message' => 'Pendaftaran Mitra disetujui.',
            'status' => 'approved',
        ]);
    }

    /**
     * Tolak pendaftaran Mitra dengan alasan wajib.
     */
    public function reject(Request $request, int $id): JsonResponse
    {
        Gate::authorize('admin.registrations.review');

        $validated = $request->validate([
            'reason' => ['required', 'string', 'min:5', 'max:500'],
        ], [
            'reason.required' => 'Alasan penolakan wajib diisi.',
            'reason.min' => 'Alasan penolakan minimal 5 karakter.',
        ]);

        $admin = $request->user();
        $reason = trim($validated['reason']);

        $result = DB::transaction(function () use ($id, $admin, $reason, $request) {
            $registration = PartnerRegistration::where('id', $id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($registration->status !== 'pending') {
                return ['error' => 'Pendaftaran ini sudah ditinjau sebelumnya dengan status ' . $registration->status . '.', 'status' => 422];
            }

            $oldStatus = $registration->status;

            $registration->recordRejection($admin->id, $reason);

            PartnerProfile::where('user_id', $registration->user_id)->update([
                'verification_status' => 'rejected',
                'rejection_reason' => $reason,
            ]);

            AdminAuditLog::record(
                admin: $admin,
                action: 'partner_registration.rejected',
                targetType: 'partner_registration',
                targetId: $registration->id,
                targetLabel: $registration->full_name,
                reason: $reason,
                oldValues: ['status' => $oldStatus],
                newValues: ['status' => 'rejected'],
                ipAddress: $request->ip(),
            );

            UserNotification::sendTo(
                userId: $registration->user_id,
                type: 'registration_rejected',
                title: 'Pendaftaran Mitra belum disetujui',
                message: "Mohon maaf, pendaftaran Mitra kamu belum dapat disetujui. Alasan: {$reason}",
                data: ['registration_id' => $registration->id, 'reason' => $reason],
            );

            return ['registration' => $registration->fresh()];
        });

        if (isset($result['error'])) {
            return response()->json(['message' => $result['error']], $result['status']);
        }

        return response()->json([
            'message' => 'Pendaftaran Mitra ditolak.',
            'status' => 'rejected',
        ]);
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    /**
     * Hitung daftar periksa persyaratan per tingkat risiko.
     *
     * @return array<string, mixed>
     */
    private function buildChecklist(PartnerRegistration $registration): array
    {
        $category = $registration->serviceType?->category;
        $risk = $category?->risk_level ?? 'low';
        $defaults = self::REQUIREMENTS[$risk] ?? self::REQUIREMENTS['low'];

        $reqPhotos = $category?->min_photos ?? $defaults['proof_photo'];
        $reqCerts = $category?->min_certificates ?? $defaults['certificate'];

        $counts = $registration->fileCountByKind();

        $nik = $this->safeDecryptNik($registration);
        $identityMet = ! empty($registration->full_name)
            && $nik !== null
            && ! str_starts_with($nik, 'PENDING-')
            && preg_match('/^\d{16}$/', $nik) === 1;

        $items = [
            [
                'key' => 'identity',
                'label' => 'Data identitas (Nama & NIK 16 digit)',
                'required' => 1,
                'actual' => $identityMet ? 1 : 0,
                'met' => $identityMet,
            ],
            [
                'key' => 'ktp',
                'label' => 'Foto KTP',
                'required' => 1,
                'actual' => $counts['ktp'],
                'met' => $counts['ktp'] >= 1,
            ],
            [
                'key' => 'selfie',
                'label' => 'Foto wajah (selfie)',
                'required' => 1,
                'actual' => $counts['selfie'],
                'met' => $counts['selfie'] >= 1,
            ],
            [
                'key' => 'proof_photo',
                'label' => 'Foto bukti pekerjaan',
                'required' => $reqPhotos,
                'actual' => $counts['proof_photo'],
                'met' => $counts['proof_photo'] >= $reqPhotos,
            ],
            [
                'key' => 'certificate',
                'label' => 'Sertifikasi keahlian',
                'required' => $reqCerts,
                'actual' => $counts['certificate'],
                'met' => $reqCerts === 0 || $counts['certificate'] >= $reqCerts,
            ],
        ];

        $allMet = collect($items)->every(fn(array $item): bool => $item['met']);

        return [
            'risk_level' => $risk,
            'risk_label' => $this->tierLabel($risk),
            'items' => $items,
            'all_met' => $allMet,
        ];
    }

    private function safeDecryptNik(PartnerRegistration $registration): ?string
    {
        if (! $registration->nik_encrypted) {
            return null;
        }

        try {
            $nik = $registration->decryptNik();
            if (str_starts_with($nik, 'PENDING-')) {
                return null;
            }

            return $nik;
        } catch (\Throwable) {
            return null;
        }
    }

    private function maskNik(PartnerRegistration $registration): ?string
    {
        $nik = $this->safeDecryptNik($registration);
        if (! $nik) {
            return null;
        }

        return str_repeat('*', max(0, strlen($nik) - 4)) . substr($nik, -4);
    }

    private function tierLabel(?string $riskLevel): string
    {
        return match ($riskLevel) {
            'low' => 'Umum',
            'medium' => 'Menengah',
            'high' => 'Tinggi',
            default => '-',
        };
    }
}
