<?php

namespace App\Http\Controllers;

use App\Models\ProfileChangeLog;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;

/**
 * Unggah, ganti, dan hapus foto profil.
 * Foto disimpan di storage privat, disajikan via URL signed sementara.
 * Foto verifikasi (selfie/KTP dari register) TIDAK tertimpa.
 */
class ProfilePhotoController extends Controller
{
    public function upload(Request $request): JsonResponse
    {
        if (RateLimiter::tooManyAttempts('photo-upload:'.$request->user()->id, 10)) {
            return response()->json(['message' => 'Terlalu banyak unggahan. Tunggu sebentar.'], 429);
        }
        RateLimiter::hit('photo-upload:'.$request->user()->id, 300);

        $request->validate([
            'photo' => ['required', 'file', 'max:2048'],
        ]);

        $file = $request->file('photo');

        // Validasi tipe isi file (bukan ekstensi)
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->file($file->getRealPath());
        if (! in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)) {
            return response()->json(['message' => 'Foto harus berformat JPG, PNG, atau WebP.'], 422);
        }

        if ($file->getSize() > 2 * 1024 * 1024) {
            return response()->json(['message' => 'Ukuran foto maksimal 2 MB.'], 422);
        }

        $user = $request->user();

        // Konversi ke WebP, hapus EXIF, batasi 800px
        $webpPath = $this->convertToWebp($file->getRealPath(), $mime);
        if (! $webpPath) {
            return response()->json(['message' => 'Gagal memproses foto. Coba file lain.'], 422);
        }

        // Hapus foto lama
        if ($user->photo_path && Storage::disk('local')->exists($user->photo_path)) {
            Storage::disk('local')->delete($user->photo_path);
        }

        $oldPath = $user->photo_path;
        $user->update(['photo_path' => $webpPath]);

        ProfileChangeLog::record($user->id, 'photo', $oldPath, $webpPath, $request->ip());

        return response()->json([
            'photo_url' => $user->photoUrl(),
            'message' => 'Foto profil berhasil diperbarui.',
        ]);
    }

    public function delete(Request $request): JsonResponse
    {
        $user = $request->user();

        // Mitra tidak boleh menghapus foto profil
        if ($user->role->value === 'partner') {
            return response()->json([
                'message' => 'Mitra tidak dapat menghapus foto profil. Gunakan fitur ganti foto.',
            ], 403);
        }

        if ($user->photo_path && Storage::disk('local')->exists($user->photo_path)) {
            Storage::disk('local')->delete($user->photo_path);
        }

        $user->update(['photo_path' => null]);
        ProfileChangeLog::record($user->id, 'photo', 'deleted', null, $request->ip());

        return response()->json([
            'photo_url' => null,
            'message' => 'Foto profil berhasil dihapus.',
        ]);
    }

    /**
     * Sajikan foto profil via signed URL.
     */
    public function serve(Request $request, int $userId)
    {
        abort_unless($request->hasValidSignature(), 403, 'Tautan foto tidak valid atau kedaluwarsa.');

        $user = User::findOrFail($userId);
        if (! $user->photo_path || ! Storage::disk('local')->exists($user->photo_path)) {
            abort(404, 'Foto tidak ditemukan.');
        }

        return response()->file(
            Storage::disk('local')->path($user->photo_path),
            ['Content-Type' => 'image/webp', 'Cache-Control' => 'private, max-age=600']
        );
    }

    private function convertToWebp(string $realPath, string $mime): ?string
    {
        $image = match ($mime) {
            'image/jpeg' => @imagecreatefromjpeg($realPath),
            'image/png' => @imagecreatefrompng($realPath),
            'image/webp' => @imagecreatefromwebp($realPath),
            default => null,
        };

        if (! $image) {
            return null;
        }

        // Batasi 800px (cukup untuk foto profil)
        $maxDim = 800;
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

        $filename = 'profile-photos/'.Str::random(40).'.webp';
        $fullPath = Storage::disk('local')->path($filename);
        $dir = dirname($fullPath);
        if (! is_dir($dir)) {
            mkdir($dir, 0755, true);
        }

        $ok = imagewebp($image, $fullPath, 82);
        imagedestroy($image);

        return $ok ? $filename : null;
    }
}
