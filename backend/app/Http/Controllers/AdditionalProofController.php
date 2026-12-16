<?php

namespace App\Http\Controllers;

use App\Models\AdditionalProof;
use App\Models\PartnerProfile;
use App\Support\MediaStorage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;

/**
 * Bukti dan sertifikasi tambahan Mitra (setelah proses register).
 * Hanya Mitra berstatus verified yang bisa menambah bukti baru.
 * Mitra pending hanya bisa melihat (read-only).
 */
class AdditionalProofController extends Controller
{
    // Batas ukuran (sama dengan proses register)
    private const MAX_PHOTO_MB = 5;

    private const MAX_VIDEO_MB = 60;

    private const MIN_VIDEO_SECONDS = 15;

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $proofs = AdditionalProof::where('user_id', $user->id)->latest()->get();

        return response()->json([
            'proofs' => $proofs->map(fn ($p) => $this->proofPayload($p)),
            'can_add' => $this->canAddProofs($user->id),
        ]);
    }

    public function upload(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! $this->canAddProofs($user->id)) {
            return response()->json([
                'message' => 'Hanya Mitra yang sudah disetujui yang dapat menambah bukti baru.',
            ], 403);
        }

        if (RateLimiter::tooManyAttempts('proof-upload:'.$user->id, 20)) {
            return response()->json(['message' => 'Terlalu banyak unggahan. Tunggu sebentar.'], 429);
        }
        RateLimiter::hit('proof-upload:'.$user->id, 60);

        $request->validate([
            'kind' => ['required', 'in:proof_photo,proof_video,certificate'],
            'title' => ['nullable', 'string', 'max:150'],
            'file' => ['required', 'file'],
        ]);

        $file = $request->file('file');
        $kind = $request->input('kind');
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->file($file->getRealPath());

        // Validasi tipe sesuai kind
        $isImage = in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true);
        $isPdf = $mime === 'application/pdf';
        $isVideo = in_array($mime, ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo'], true);

        if (in_array($kind, ['proof_photo'], true) && ! $isImage) {
            return response()->json(['message' => 'Foto harus berformat JPG, PNG, atau WebP.'], 422);
        }
        if ($kind === 'certificate' && ! $isImage && ! $isPdf) {
            return response()->json(['message' => 'Sertifikasi harus berupa gambar atau PDF.'], 422);
        }
        if ($kind === 'proof_video' && ! $isVideo) {
            return response()->json(['message' => 'Video harus berformat MP4, WebM, MOV, atau AVI.'], 422);
        }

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

            return response()->json(['message' => "Ukuran file maksimal {$limitMb} MB."], 422);
        }

        $durationSeconds = null;
        if ($kind === 'proof_video') {
            $durationSeconds = $this->getVideoDuration($file->getRealPath());
            if ($durationSeconds !== null && $durationSeconds < self::MIN_VIDEO_SECONDS) {
                return response()->json(['message' => 'Durasi video minimal '.self::MIN_VIDEO_SECONDS.' detik.'], 422);
            }
        }

        // Aturan lokasi (Butir 5):
        // - proof_photo (foto bukti pekerjaan Mitra): PUBLIK di backend/public/uploads/partner-proofs/{user_id}/
        // - certificate & proof_video: PRIVAT di backend/storage/app/private/assets/...
        if ($kind === 'proof_photo') {
            $storagePath = MediaStorage::savePublicWebp($file->getRealPath(), $mime, "partner-proofs/{$user->id}");
        } else {
            $sub = $kind === 'certificate' ? "certificates/{$user->id}" : "proof-videos/{$user->id}";
            if ($isImage) {
                $storagePath = MediaStorage::savePrivateWebp($file->getRealPath(), $mime, $sub);
            } else {
                $ext = $isPdf ? 'pdf' : ($file->getClientOriginalExtension() ?: 'bin');
                $storagePath = MediaStorage::savePrivateRaw($file->getRealPath(), $sub, $ext);
            }
        }

        $proof = AdditionalProof::create([
            'user_id' => $user->id,
            'kind' => $kind,
            'path' => $storagePath,
            'title' => $request->input('title'),
            'mime' => $mime,
            'size' => $file->getSize(),
            'duration_seconds' => $durationSeconds,
            'review_status' => 'pending',
        ]);

        return response()->json([
            'proof' => $this->proofPayload($proof),
            'message' => 'Bukti berhasil diunggah dan menunggu peninjauan admin.',
        ], 201);
    }

    public function destroy(Request $request, int $proofId): JsonResponse
    {
        $user = $request->user();
        $proof = AdditionalProof::where('id', $proofId)->where('user_id', $user->id)->firstOrFail();

        if (! $proof->isDeletable()) {
            // Cek apakah penghapusan melanggar syarat minimum
            $profile = PartnerProfile::where('user_id', $user->id)->first();
            if ($proof->isApproved() && $profile) {
                $risk = $profile->service_category_risk ?? 'low';
                $minRequired = $this->minRequired($risk);
                $approvedCount = AdditionalProof::where('user_id', $user->id)
                    ->where('kind', $proof->kind)
                    ->where('review_status', 'approved')
                    ->count();

                if ($approvedCount <= ($minRequired[$proof->kind] ?? 0)) {
                    return response()->json([
                        'message' => 'Bukti ini tidak dapat dihapus karena jumlah bukti terverifikasi akan turun di bawah syarat minimum tingkat kamu.',
                    ], 422);
                }
            }

            if ($proof->isApproved()) {
                return response()->json([
                    'message' => 'Bukti yang sudah disetujui tidak dapat dihapus.',
                ], 422);
            }
        }

        if (MediaStorage::isPublicUpload($proof->path)) {
            MediaStorage::deletePublic($proof->path);
        } else {
            MediaStorage::deletePrivate($proof->path);
        }
        $proof->delete();

        return response()->json(['message' => 'Bukti berhasil dihapus.']);
    }

    /**
     * Sajikan berkas bukti via URL signed (pemilik dan admin saja).
     */
    public function serve(Request $request, int $proofId)
    {
        abort_unless($request->hasValidSignature(), 403);

        $proof = AdditionalProof::findOrFail($proofId);

        if (MediaStorage::isPublicUpload($proof->path)) {
            $publicFile = MediaStorage::resolvePublicFilePath($proof->path);
            if (! $publicFile) {
                abort(404, 'Berkas tidak ditemukan.');
            }

            return response()->file($publicFile, ['Content-Type' => 'image/webp', 'Cache-Control' => 'public, max-age=86400']);
        }

        // Hanya pemilik (via signed URL yang diterbitkan API)
        if (! Storage::disk('local')->exists($proof->path)) {
            abort(404, 'Berkas tidak ditemukan.');
        }

        $contentType = str_ends_with($proof->path, '.pdf')
            ? 'application/pdf'
            : (str_ends_with($proof->path, '.webp') ? 'image/webp' : 'application/octet-stream');

        return response()->file(
            Storage::disk('local')->path($proof->path),
            ['Content-Type' => $contentType, 'Cache-Control' => 'private, max-age=600']
        );
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    private function canAddProofs(int $userId): bool
    {
        $profile = PartnerProfile::where('user_id', $userId)->first();

        return $profile && $profile->verification_status === 'verified';
    }

    private function proofPayload(AdditionalProof $proof): array
    {
        return [
            'id' => $proof->id,
            'kind' => $proof->kind,
            'title' => $proof->title,
            'mime' => $proof->mime,
            'size' => $proof->size,
            'duration_seconds' => $proof->duration_seconds,
            'review_status' => $proof->review_status,
            'rejection_reason' => $proof->rejection_reason,
            'reviewed_at' => $proof->reviewed_at?->toISOString(),
            'created_at' => $proof->created_at->toISOString(),
            'url' => MediaStorage::isPublicUpload($proof->path)
                ? MediaStorage::publicUrl($proof->path)
                : URL::temporarySignedRoute('profile.proof.serve', now()->addMinutes(10), ['proofId' => $proof->id]),
            'is_deletable' => $proof->isDeletable(),
        ];
    }

    private function minRequired(string $risk): array
    {
        return match ($risk) {
            'medium' => ['proof_photo' => 4, 'proof_video' => 1, 'certificate' => 1],
            'high' => ['proof_photo' => 5, 'proof_video' => 2, 'certificate' => 2],
            default => ['proof_photo' => 3, 'proof_video' => 1, 'certificate' => 0],
        };
    }

    private function getVideoDuration(string $filePath): ?int
    {
        $out = shell_exec(sprintf(
            'ffprobe -v error -show_entries format=duration -of csv=p=0 %s 2>/dev/null',
            escapeshellarg($filePath)
        ));

        return ($out && is_numeric(trim($out))) ? (int) floor((float) trim($out)) : null;
    }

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
}
