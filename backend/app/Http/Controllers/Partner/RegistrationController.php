<?php

namespace App\Http\Controllers\Partner;

use App\Http\Controllers\Controller;
use App\Models\AppSetting;
use App\Models\Category;
use App\Models\PartnerRegistration;
use App\Models\PhysicalQuestion;
use App\Models\RegistrationFile;
use App\Support\MediaStorage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;

/**
 * Alur wizard pendaftaran Mitra (langkah 1–7).
 * Setiap langkah disimpan ke server (draft) sehingga Mitra bisa resume.
 */
class RegistrationController extends Controller
{
    // Batas ukuran berkas
    private const MAX_PHOTO_MB = 5;     // KTP, selfie, foto bukti, sertifikasi

    private const MAX_VIDEO_MB = 60;    // video bukti

    private const MIN_VIDEO_SECONDS = 15;

    private const MAX_VIDEO_SECONDS = 30;

    // Batas berkas per jenis. Foto bukti minimal 3 untuk SEMUA tingkat
    // (angka tunggal — jangan menulis ulang di tempat lain).
    private const MIN_PROOF_PHOTOS = 3;

    private const REQUIREMENTS = [
        'low' => ['proof_photo' => self::MIN_PROOF_PHOTOS, 'proof_video' => 1, 'certificate' => 0],
        'medium' => ['proof_photo' => self::MIN_PROOF_PHOTOS, 'proof_video' => 1, 'certificate' => 1],
        'high' => ['proof_photo' => self::MIN_PROOF_PHOTOS, 'proof_video' => 2, 'certificate' => 2],
    ];

    // Kunci data fisik yang dihapus dari form (tidak lagi divalidasi/ditampilkan).
    // Data lama yang tersimpan tidak dihapus; hanya diabaikan.
    private const REMOVED_PHYSICAL_KEYS = [
        'height',
        'weight',
        'blood_type',
        'skin_allergy',
    ];

    // -------------------------------------------------------------------------
    // Ambil / buat pendaftaran aktif Mitra
    // -------------------------------------------------------------------------

    public function show(Request $request): JsonResponse
    {
        $registration = $this->getOrCreateRegistration($request->user()->id);
        $registration->load(['serviceType.category', 'files']);

        return response()->json([
            'registration' => $this->registrationPayload($registration),
        ]);
    }

    // -------------------------------------------------------------------------
    // Langkah 1: pilih tingkat + jenis pekerjaan
    // -------------------------------------------------------------------------

    public function saveStep1(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'service_type_id' => ['required', 'integer', \Illuminate\Validation\Rule::exists('service_types', 'id')->where('is_active', true)],
        ]);

        $registration = $this->getOrCreateRegistration($request->user()->id);

        $registration->update([
            'service_type_id' => $validated['service_type_id'],
            'current_step' => max($registration->current_step, 2),
        ]);

        $registration->load('serviceType.category');

        return response()->json([
            'registration' => $this->registrationPayload($registration),
        ]);
    }

    // -------------------------------------------------------------------------
    // Langkah 3: identitas (NIK) + alamat KTP
    // -------------------------------------------------------------------------

    public function saveStep3(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nik' => ['required', 'digits:16'],
            'full_name' => ['required', 'string', 'max:100'],
            'birth_place' => ['nullable', 'string', 'max:60'],
            'birth_date' => ['nullable', 'date'],
            'gender' => ['nullable', 'in:L,P'],
            'ktp_province_code' => ['required', 'string', 'max:10'],
            'ktp_province_name' => ['required', 'string', 'max:100'],
            'ktp_regency_code' => ['required', 'string', 'max:10'],
            'ktp_regency_name' => ['required', 'string', 'max:100'],
            'ktp_district_code' => ['nullable', 'string', 'max:20'],
            'ktp_district_name' => ['nullable', 'string', 'max:100'],
            'ktp_village_code' => ['nullable', 'string', 'max:20'],
            'ktp_village_name' => ['nullable', 'string', 'max:100'],
            'ktp_address_detail' => ['required', 'string', 'max:255'],
            'ktp_postal_code' => ['nullable', 'string', 'max:10'],
        ]);

        $registration = $this->getOrCreateRegistration($request->user()->id);

        // Cek keunikan NIK (kecuali untuk pendaftaran ini sendiri)
        $nikHash = PartnerRegistration::nikHash($validated['nik']);
        $taken = PartnerRegistration::where('nik_hash', $nikHash)
            ->where('id', '!=', $registration->id)
            ->exists();

        if ($taken) {
            return response()->json([
                'message' => 'Validasi gagal.',
                'errors' => ['nik' => ['NIK ini sudah terdaftar pada satu akun Mitra. Gunakan NIK lain atau hubungi bantuan.']],
            ], 422);
        }

        $registration->update([
            'nik_encrypted' => PartnerRegistration::encryptNik($validated['nik']),
            'nik_hash' => $nikHash,
            'full_name' => $validated['full_name'],
            'birth_place' => $validated['birth_place'] ?? null,
            'birth_date' => $validated['birth_date'] ?? null,
            'gender' => $validated['gender'] ?? null,
            'ktp_province_code' => $validated['ktp_province_code'],
            'ktp_province_name' => $validated['ktp_province_name'],
            'ktp_regency_code' => $validated['ktp_regency_code'],
            'ktp_regency_name' => $validated['ktp_regency_name'],
            'ktp_district_code' => $validated['ktp_district_code'] ?? null,
            'ktp_district_name' => $validated['ktp_district_name'] ?? null,
            'ktp_village_code' => $validated['ktp_village_code'] ?? null,
            'ktp_village_name' => $validated['ktp_village_name'] ?? null,
            'ktp_address_detail' => $validated['ktp_address_detail'],
            'ktp_postal_code' => $validated['ktp_postal_code'] ?? null,
            'current_step' => max($registration->current_step, 4),
        ]);

        // Update nama di tabel users
        $request->user()->update(['name' => $validated['full_name']]);

        return response()->json([
            'registration' => $this->registrationPayload($registration->fresh()),
        ]);
    }

    // -------------------------------------------------------------------------
    // Langkah 4: alamat domisili
    // -------------------------------------------------------------------------

    public function saveStep4(Request $request): JsonResponse
    {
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
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
        ]);

        $registration = $this->getOrCreateRegistration($request->user()->id);
        $registration->update(array_merge($validated, [
            'current_step' => max($registration->current_step, 5),
        ]));

        return response()->json([
            'registration' => $this->registrationPayload($registration->fresh()),
        ]);
    }

    // -------------------------------------------------------------------------
    // Langkah 5: data fisik
    // -------------------------------------------------------------------------

    public function saveStep5(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'physical_answers' => ['present', 'array'],
            'physical_answers.experience_years' => ['required', 'integer', 'min:0', 'max:65535'],
        ]);

        $registration = $this->getOrCreateRegistration($request->user()->id);

        // Buang kunci pertanyaan yang sudah dihapus dari form
        $answers = collect($request->input('physical_answers'))
            ->reject(fn ($v, $k) => in_array($k, self::REMOVED_PHYSICAL_KEYS, true))
            ->all();
        $answers['experience_years'] = (int) $validated['physical_answers']['experience_years'];

        $registration->update([
            'physical_answers' => $answers,
            'current_step' => max($registration->current_step, 6),
        ]);

        return response()->json([
            'registration' => $this->registrationPayload($registration->fresh()),
        ]);
    }

    // -------------------------------------------------------------------------
    // Langkah 6: unggah berkas
    // -------------------------------------------------------------------------

    public function uploadFile(Request $request): JsonResponse
    {
        $request->validate([
            'kind' => ['required', 'in:ktp,selfie,proof_photo,proof_video,certificate'],
            'file' => ['required', 'file'],
        ]);

        // Rate limit unggah per user
        if (RateLimiter::tooManyAttempts('upload-reg:'.$request->user()->id, 20)) {
            return response()->json([
                'message' => 'Terlalu banyak unggahan. Tunggu sebentar.',
            ], 429);
        }
        RateLimiter::hit('upload-reg:'.$request->user()->id, 60);

        $registration = $this->getOrCreateRegistration($request->user()->id);

        $file = $request->file('file');
        $kind = $request->input('kind');

        // Validasi tipe isi file (bukan ekstensi)
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->file($file->getRealPath());
        $isImage = in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true);
        $isPdf = $mime === 'application/pdf';
        $isVideo = in_array($mime, ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo'], true);

        // Validasi tipe sesuai kind
        if (in_array($kind, ['ktp', 'selfie', 'proof_photo'], true) && ! $isImage) {
            return response()->json([
                'message' => 'File harus berupa gambar (JPG, PNG, atau WebP).',
            ], 422);
        }
        if ($kind === 'certificate' && ! $isImage && ! $isPdf) {
            return response()->json([
                'message' => 'Sertifikasi harus berupa gambar (JPG, PNG, WebP) atau PDF.',
            ], 422);
        }
        if ($kind === 'proof_video' && ! $isVideo) {
            return response()->json([
                'message' => 'Video harus berformat MP4, WebM, MOV, atau AVI.',
            ], 422);
        }

        // Validasi ukuran (foto bukti pekerjaan publik maks 2 MB sesuai aturan Butir 5)
        $maxBytes = match ($kind) {
            'proof_video' => self::MAX_VIDEO_MB * 1024 * 1024,
            'proof_photo' => MediaStorage::MAX_PUBLIC_PHOTO_BYTES,
            default => self::MAX_PHOTO_MB * 1024 * 1024,
        };
        if ($file->getSize() > $maxBytes) {
            $limitMb = match ($kind) {
                'proof_video' => self::MAX_VIDEO_MB,
                'proof_photo' => 2,
                default => self::MAX_PHOTO_MB,
            };

            return response()->json([
                'message' => "Ukuran file maksimal {$limitMb} MB.",
            ], 422);
        }

        // Durasi video via ffprobe (min 15, maks 30 detik)
        $durationSeconds = null;
        if ($kind === 'proof_video') {
            $durationSeconds = $this->getVideoDuration($file->getRealPath());
            if ($durationSeconds !== null && $durationSeconds < self::MIN_VIDEO_SECONDS) {
                return response()->json([
                    'message' => 'Durasi video minimal '.self::MIN_VIDEO_SECONDS.' detik.',
                ], 422);
            }
            if ($durationSeconds !== null && $durationSeconds > self::MAX_VIDEO_SECONDS) {
                return response()->json([
                    'message' => 'Durasi video maksimal '.self::MAX_VIDEO_SECONDS.' detik. Persingkat video kamu.',
                ], 422);
            }
        }

        // Aturan lokasi penyimpanan (Butir 5):
        // - proof_photo (foto bukti pekerjaan Mitra): PUBLIK di backend/public/uploads/partner-proofs/{user_id}/
        // - ktp, selfie, certificate, proof_video: PRIVAT di backend/storage/app/private/assets/{jenis}/
        if ($kind === 'proof_photo') {
            $storagePath = MediaStorage::savePublicWebp(
                $file->getRealPath(),
                $mime,
                "partner-proofs/{$request->user()->id}",
            );
        } else {
            $sub = match ($kind) {
                'ktp' => "ktp/{$registration->id}",
                'selfie' => "selfie/{$registration->id}",
                'certificate' => "certificates/{$registration->id}",
                'proof_video' => "proof-videos/{$registration->id}",
                default => "misc/{$registration->id}",
            };

            if ($isImage) {
                $storagePath = MediaStorage::savePrivateWebp($file->getRealPath(), $mime, $sub);
            } else {
                $ext = $isPdf ? 'pdf' : ($file->getClientOriginalExtension() ?: 'bin');
                $storagePath = MediaStorage::savePrivateRaw($file->getRealPath(), $sub, $ext);
            }
        }

        // Selfie tersimpan sebagai berkas pendaftaran; foto profil
        // (dipakai chat/katalog) baru dipasang SETELAH akun disetujui admin.

        $regFile = RegistrationFile::create([
            'registration_id' => $registration->id,
            'kind' => $kind,
            'path' => $storagePath,
            'mime' => $isImage ? 'image/webp' : $mime,
            'size' => $file->getSize(),
            'duration_seconds' => $durationSeconds,
        ]);

        if ($registration->current_step < 6) {
            $registration->update(['current_step' => 6]);
        }

        $registration->load('files');

        return response()->json([
            'file' => $this->fileItemPayload($regFile, $registration->user_id),
            'file_counts' => $registration->fileCountByKind(),
        ], 201);
    }

    public function deleteFile(Request $request, int $fileId): JsonResponse
    {
        $registration = $this->getOrCreateRegistration($request->user()->id);
        $file = RegistrationFile::where('id', $fileId)
            ->where('registration_id', $registration->id)
            ->firstOrFail();

        if (MediaStorage::isPublicUpload($file->path)) {
            MediaStorage::deletePublic($file->path);
        } else {
            MediaStorage::deletePrivate($file->path);
        }
        $file->delete();

        $registration->load('files');

        return response()->json([
            'deleted' => true,
            'file_counts' => $registration->fileCountByKind(),
        ]);
    }

    // -------------------------------------------------------------------------
    // Ambil berkas via URL signed
    // -------------------------------------------------------------------------

    public function serveFile(Request $request, int $fileId)
    {
        abort_unless($request->hasValidSignature(), 403, 'Tautan berkas tidak valid atau kedaluwarsa.');

        $file = RegistrationFile::findOrFail($fileId);
        $registration = $file->registration;

        // Pastikan tautan signed milik pengguna yang berhak (via uid di URL signed atau auth user)
        $signedUid = $request->query('uid');
        $authUid = $request->user()?->id;
        if ($authUid !== null && $registration->user_id !== $authUid) {
            abort(403, 'Tidak berhak mengakses berkas ini.');
        }
        if ($authUid === null && (string) $signedUid !== (string) $registration->user_id) {
            abort(403, 'Tidak berhak mengakses berkas ini.');
        }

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
            $file->mime === 'application/pdf' => 'application/pdf',
            str_contains($file->path, '.webp') => 'image/webp',
            str_contains($file->path, '.mp4') => 'video/mp4',
            str_contains($file->path, '.webm') => 'video/webm',
            default => 'application/octet-stream',
        };

        return response()->file(
            Storage::disk('local')->path($file->path),
            ['Content-Type' => $contentType, 'Cache-Control' => 'private, max-age=600']
        );
    }

    // -------------------------------------------------------------------------
    // Langkah 7: submit (kirim untuk ditinjau)
    // -------------------------------------------------------------------------

    public function submit(Request $request): JsonResponse
    {
        $request->validate([
            'consent' => ['required', 'accepted'],
        ]);

        $registration = $this->getOrCreateRegistration($request->user()->id);
        $registration->load(['serviceType.category', 'files']);

        // Draft = pengajuan pertama; rejected = pengajuan ulang.
        if (! $registration->isDraft() && ! $registration->isRejected()) {
            return response()->json([
                'message' => 'Pendaftaran sudah dikirim.',
            ], 422);
        }

        // Validasi kelengkapan berkas
        $errors = $this->validateRequirements($registration);
        if (! empty($errors)) {
            return response()->json([
                'message' => 'Berkas belum lengkap.',
                'requirement_errors' => $errors,
            ], 422);
        }

        DB::transaction(function () use ($registration) {
            if ($registration->isRejected()) {
                // Pengajuan ulang: catat jumlah pengajuan, kembali ke pending.
                $registration->markResubmitted();
            } else {
                $registration->update([
                    'status' => 'pending',
                    'submitted_at' => now(),
                    'current_step' => 7,
                ]);
            }
        });

        return response()->json([
            'registration' => $this->registrationPayload($registration->fresh()),
        ]);
    }

    // -------------------------------------------------------------------------
    // Helper: ambil data fisik untuk jenis pekerjaan
    // -------------------------------------------------------------------------

    public function physicalQuestions(Request $request): JsonResponse
    {
        $serviceTypeId = (int) $request->query('service_type_id');
        if (! $serviceTypeId) {
            return response()->json(['questions' => []]);
        }

        $questions = PhysicalQuestion::where('service_type_id', $serviceTypeId)
            ->whereNotIn('key', self::REMOVED_PHYSICAL_KEYS)
            ->orderBy('sort_order')
            ->get();

        return response()->json([
            'questions' => $questions->map(fn ($q) => [
                'key' => $q->key,
                'label' => $q->label,
                'type' => $q->type,
                'options' => $q->options,
                'unit' => $q->unit,
                'is_common' => $q->is_common,
                'required' => $q->required,
            ]),
        ]);
    }

    // -------------------------------------------------------------------------
    // Daftar kategori + jenis pekerjaan (untuk langkah 1)
    // -------------------------------------------------------------------------

    public function serviceTypes(): JsonResponse
    {
        $categories = Category::query()
            ->with(['serviceTypes' => fn ($q) => $q->active()->orderBy('sort_order')])
            ->orderBy('sort_order')
            ->get();

        return response()->json([
            'categories' => $categories->map(fn ($cat) => [
                'name' => $cat->name,
                'slug' => $cat->slug,
                'risk_level' => $cat->risk_level,
                'min_photos' => $cat->min_photos,
                'min_videos' => $cat->min_videos,
                'min_certificates' => $cat->min_certificates,
                'types' => $cat->serviceTypes->map(fn ($t) => [
                    'id' => $t->id,
                    'name' => $t->name,
                    'slug' => $t->slug,
                    'icon' => $t->icon,
                ])->values(),
            ]),
        ]);
    }

    // =========================================================================
    // Private helpers
    // =========================================================================

    private function getOrCreateRegistration(int $userId): PartnerRegistration
    {
        return PartnerRegistration::firstOrCreate(
            ['user_id' => $userId],
            [
                'nik_encrypted' => PartnerRegistration::encryptNik('PENDING-'.$userId),
                'nik_hash' => PartnerRegistration::nikHash('PENDING-'.$userId),
                'full_name' => 'Mitra',
            ]
        );
    }

    private function validateRequirements(PartnerRegistration $registration): array
    {
        $errors = [];
        $riskLevel = $registration->serviceType?->category?->risk_level ?? 'low';
        $req = self::REQUIREMENTS[$riskLevel] ?? self::REQUIREMENTS['low'];
        $counts = $registration->fileCountByKind();

        if ($counts['ktp'] < 1) {
            $errors[] = 'Foto KTP belum diunggah.';
        }
        if ($counts['selfie'] < 1) {
            $errors[] = 'Foto wajah (selfie) belum diunggah.';
        }
        if ($counts['proof_photo'] < $req['proof_photo']) {
            $errors[] = "Foto bukti kurang. Butuh minimal {$req['proof_photo']}, baru ada {$counts['proof_photo']}.";
        }
        if ($counts['proof_video'] < $req['proof_video']) {
            $errors[] = "Video bukti kurang. Butuh minimal {$req['proof_video']}, baru ada {$counts['proof_video']}.";
        }
        if ($req['certificate'] > 0 && $counts['certificate'] < $req['certificate']) {
            $errors[] = "Sertifikasi kurang. Butuh minimal {$req['certificate']}, baru ada {$counts['certificate']}.";
        }
        if (empty($registration->full_name) || $registration->nik_hash === PartnerRegistration::nikHash('PENDING-'.$registration->user_id)) {
            $errors[] = 'Data identitas (NIK dan nama lengkap) belum diisi.';
        }
        if (! $registration->service_type_id) {
            $errors[] = 'Jenis pekerjaan belum dipilih.';
        }

        return $errors;
    }

    private function registrationPayload(PartnerRegistration $registration): array
    {
        $registration->loadMissing(['serviceType.category', 'files']);
        $riskLevel = $registration->serviceType?->category?->risk_level ?? null;
        $req = $riskLevel ? (self::REQUIREMENTS[$riskLevel] ?? self::REQUIREMENTS['low']) : null;
        $counts = $registration->fileCountByKind();

        // NIK: tampilkan 4 digit terakhir saja
        $nikMasked = null;
        try {
            if ($registration->nik_encrypted && ! str_starts_with($registration->decryptNik(), 'PENDING-')) {
                $nik = $registration->decryptNik();
                $nikMasked = str_repeat('*', 12).substr($nik, -4);
            }
        } catch (\Throwable) {
        }

        return [
            'id' => $registration->id,
            'status' => $registration->status,
            'current_step' => $registration->current_step,
            'nik_masked' => $nikMasked,
            'full_name' => $registration->full_name,
            'birth_date' => $registration->birth_date?->toDateString(),
            'gender' => $registration->gender,
            'birth_place' => $registration->birth_place,
            'ktp' => [
                'province_code' => $registration->ktp_province_code,
                'province_name' => $registration->ktp_province_name,
                'regency_code' => $registration->ktp_regency_code,
                'regency_name' => $registration->ktp_regency_name,
                'district_code' => $registration->ktp_district_code,
                'district_name' => $registration->ktp_district_name,
                'village_code' => $registration->ktp_village_code,
                'village_name' => $registration->ktp_village_name,
                'address_detail' => $registration->ktp_address_detail,
                'postal_code' => $registration->ktp_postal_code,
            ],
            'domicile_same_as_ktp' => $registration->domicile_same_as_ktp,
            'domicile' => [
                'province_code' => $registration->domicile_province_code,
                'province_name' => $registration->domicile_province_name,
                'regency_code' => $registration->domicile_regency_code,
                'regency_name' => $registration->domicile_regency_name,
                'district_code' => $registration->domicile_district_code,
                'district_name' => $registration->domicile_district_name,
                'village_code' => $registration->domicile_village_code,
                'village_name' => $registration->domicile_village_name,
                'address_detail' => $registration->domicile_address_detail,
                'postal_code' => $registration->domicile_postal_code,
            ],
            'latitude' => $registration->latitude,
            'longitude' => $registration->longitude,
            'physical_answers' => collect($registration->physical_answers ?? [])
                ->reject(fn ($v, $k) => in_array($k, self::REMOVED_PHYSICAL_KEYS, true))
                ->all(),
            'service_type' => $registration->serviceType ? [
                'id' => $registration->serviceType->id,
                'name' => $registration->serviceType->name,
                'slug' => $registration->serviceType->slug,
                'category' => [
                    'name' => $registration->serviceType->category?->name,
                    'risk_level' => $riskLevel,
                ],
            ] : null,
            'files' => $registration->files
                ->map(fn (RegistrationFile $f) => $this->fileItemPayload($f, $registration->user_id))
                ->values(),
            'requirements' => $req ? array_merge($req, ['ktp' => 1, 'selfie' => 1]) : null,
            'file_counts' => $counts,
            'submitted_at' => $registration->submitted_at?->toISOString(),
            'reviewed_at' => $registration->reviewed_at?->toISOString(),
            'rejection_reason' => $registration->rejection_reason,
            'rejection_history' => $registration->rejection_history ?? [],
            'submission_count' => $registration->submission_count ?? 1,
            // Perkiraan waktu verifikasi admin (pengaturan, bukan teks tertanam)
            'verification' => [
                'min_days' => AppSetting::getInt('verification_min_days', 1),
                'max_days' => AppSetting::getInt('verification_max_days', 3),
            ],
            // Batas unggah video bukti untuk validasi real-time frontend
            'video_duration' => [
                'min_seconds' => self::MIN_VIDEO_SECONDS,
                'max_seconds' => self::MAX_VIDEO_SECONDS,
            ],
        ];
    }

    private function fileItemPayload(RegistrationFile $file, int $userId): array
    {
        $url = MediaStorage::isPublicUpload($file->path)
            ? MediaStorage::publicUrl($file->path)
            : $this->signedFileUrl($file->id, $userId);

        return [
            'id' => $file->id,
            'kind' => $file->kind,
            'mime' => $file->mime,
            'size' => $file->size,
            'duration_seconds' => $file->duration_seconds,
            'url' => $url,
        ];
    }

    private function signedFileUrl(int $fileId, int $userId): string
    {
        return URL::temporarySignedRoute('partner.registration.file', now()->addMinutes(30), [
            'fileId' => $fileId,
            'uid' => $userId,
        ]);
    }

    /** Konversi gambar ke WebP (GD, buang EXIF, max 1280px). */
    private function saveAsWebp(string $realPath, string $mime, string $storagePath): void
    {
        $image = match ($mime) {
            'image/jpeg' => @imagecreatefromjpeg($realPath),
            'image/png' => @imagecreatefrompng($realPath),
            'image/webp' => @imagecreatefromwebp($realPath),
            default => null,
        };

        if (! $image) {
            Storage::disk('local')->put($storagePath, file_get_contents($realPath));

            return;
        }

        $maxDim = 1280;
        $w = imagesx($image);
        $h = imagesy($image);
        if ($w > $maxDim || $h > $maxDim) {
            $scale = min($maxDim / $w, $maxDim / $h);
            $resized = imagescale($image, (int) round($w * $scale), (int) round($h * $scale));
            if ($resized) {
                imagedestroy($image);
                $image = $resized;
            }
        }

        $fullPath = Storage::disk('local')->path($storagePath);
        $dir = dirname($fullPath);
        if (! is_dir($dir)) {
            mkdir($dir, 0755, true);
        }
        imagewebp($image, $fullPath, 82);
        imagedestroy($image);
    }

    /** Dapatkan durasi video lewat ffprobe. */
    private function getVideoDuration(string $filePath): ?int
    {
        $ffprobe = shell_exec(sprintf(
            'ffprobe -v error -show_entries format=duration -of csv=p=0 %s 2>/dev/null',
            escapeshellarg($filePath)
        ));

        if ($ffprobe && is_numeric(trim($ffprobe))) {
            return (int) floor((float) trim($ffprobe));
        }

        return null;
    }
}
