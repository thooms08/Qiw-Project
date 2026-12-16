<?php

namespace App\Support;

use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Manajemen penyimpanan media QIW (Butir 5).
 *
 * Aturan lokasi:
 * - Privat (disk 'local' -> backend/storage/app/private/assets/...):
 *   foto KTP, selfie verifikasi, foto profil Customer & Mitra, sertifikasi,
 *   video bukti Mitra, dan foto bukti pelaksanaan order.
 * - Publik (backend/public/uploads/... — tanpa symlink storage:link):
 *   foto layanan (katalog) dan foto bukti pekerjaan Mitra.
 */
class MediaStorage
{
    public const MAX_PUBLIC_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB

    /**
     * Simpan gambar publik sebagai WebP dengan nama acak di backend/public/uploads/{subfolder}/.
     * Mengembalikan URL relatif (/uploads/...) agar bekerja di localhost, ngrok, maupun satu situs.
     */
    public static function savePublicWebp(
        string $realPath,
        string $mime,
        string $subfolder,
        int $maxDim = 1280,
        int $quality = 84,
    ): string {
        $cleanSub = trim(str_replace('\\', '/', $subfolder), '/');
        $filename = Str::random(40).'.webp';
        $relative = "uploads/{$cleanSub}/{$filename}";
        $fullPath = public_path($relative);

        self::ensureDirectory(dirname($fullPath));
        self::writeWebp($realPath, $mime, $fullPath, $maxDim, $quality);

        return '/'.$relative;
    }

    /**
     * Simpan berkas privat gambar sebagai WebP di backend/storage/app/private/assets/{subfolder}/.
     * Mengembalikan path relatif terhadap disk 'local' (assets/...).
     */
    public static function savePrivateWebp(
        string $realPath,
        string $mime,
        string $subfolder,
        int $maxDim = 1280,
        int $quality = 82,
    ): string {
        $cleanSub = trim(str_replace('\\', '/', $subfolder), '/');
        $storagePath = "assets/{$cleanSub}/".Str::random(40).'.webp';
        $fullPath = Storage::disk('local')->path($storagePath);

        self::ensureDirectory(dirname($fullPath));
        self::writeWebp($realPath, $mime, $fullPath, $maxDim, $quality);

        return $storagePath;
    }

    /**
     * Simpan berkas privat non-gambar (PDF, video) di backend/storage/app/private/assets/{subfolder}/.
     */
    public static function savePrivateRaw(string $realPath, string $subfolder, string $ext): string
    {
        $cleanSub = trim(str_replace('\\', '/', $subfolder), '/');
        $cleanExt = preg_replace('/[^a-zA-Z0-9]/', '', $ext) ?: 'bin';
        $storagePath = "assets/{$cleanSub}/".Str::random(40).'.'.strtolower($cleanExt);
        Storage::disk('local')->put($storagePath, file_get_contents($realPath));

        return $storagePath;
    }

    /**
     * Salin berkas privat ke subfolder privat baru di bawah assets/.
     */
    public static function copyPrivate(string $fromPath, string $subfolder): ?string
    {
        if (! Storage::disk('local')->exists($fromPath)) {
            return null;
        }
        $cleanSub = trim(str_replace('\\', '/', $subfolder), '/');
        $ext = pathinfo($fromPath, PATHINFO_EXTENSION) ?: 'webp';
        $target = "assets/{$cleanSub}/".Str::random(40).'.'.strtolower($ext);
        Storage::disk('local')->copy($fromPath, $target);

        return $target;
    }

    /**
     * Apakah path/URL menunjuk ke unggahan publik di backend/public/uploads/.
     */
    public static function isPublicUpload(?string $urlOrPath): bool
    {
        if (! $urlOrPath) {
            return false;
        }

        return self::extractPublicRelative($urlOrPath) !== null;
    }

    /**
     * URL publik relatif (/uploads/...) dari path/URL unggahan publik.
     */
    public static function publicUrl(string $urlOrPath): string
    {
        $rel = self::extractPublicRelative($urlOrPath);

        return $rel !== null ? '/'.$rel : $urlOrPath;
    }

    /**
     * Ambil path absolut di public/uploads jika file ada (aman dari path traversal).
     */
    public static function resolvePublicFilePath(?string $urlOrPath): ?string
    {
        $rel = self::extractPublicRelative($urlOrPath);
        if ($rel === null) {
            return null;
        }

        $base = realpath(public_path('uploads'));
        $full = public_path($rel);
        if (! $base || ! is_file($full)) {
            return null;
        }

        $resolved = realpath($full);
        if (! $resolved || ! str_starts_with($resolved, $base)) {
            return null;
        }

        return $resolved;
    }

    /**
     * Hapus berkas publik (uploads/...) atau legacy storage/public bila ada.
     */
    public static function deletePublic(?string $urlOrPath): void
    {
        if (! $urlOrPath) {
            return;
        }

        $resolved = self::resolvePublicFilePath($urlOrPath);
        if ($resolved && is_file($resolved)) {
            @unlink($resolved);

            return;
        }

        // Bersihkan juga bila masih memakai URL legacy /storage/...
        $parsedPath = parse_url($urlOrPath, PHP_URL_PATH) ?: $urlOrPath;
        if (str_starts_with($parsedPath, '/storage/')) {
            $legacy = ltrim(substr($parsedPath, strlen('/storage/')), '/');
            if ($legacy !== '' && ! str_contains($legacy, '..') && Storage::disk('public')->exists($legacy)) {
                Storage::disk('public')->delete($legacy);
            }
        }
    }

    /**
     * Hapus berkas privat di disk 'local' bila ada.
     */
    public static function deletePrivate(?string $path): void
    {
        if ($path && ! self::isPublicUpload($path) && Storage::disk('local')->exists($path)) {
            Storage::disk('local')->delete($path);
        }
    }

    /**
     * Deteksi MIME sebenarnya dari isi file.
     */
    public static function detectMime(string $realPath): string
    {
        return (string) (new \finfo(FILEINFO_MIME_TYPE))->file($realPath);
    }

    public static function isAllowedImageMime(string $mime): bool
    {
        return in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true);
    }

    private static function extractPublicRelative(?string $urlOrPath): ?string
    {
        if (! $urlOrPath) {
            return null;
        }

        $path = parse_url($urlOrPath, PHP_URL_PATH) ?: $urlOrPath;
        $path = ltrim(str_replace('\\', '/', $path), '/');

        if (! str_starts_with($path, 'uploads/')) {
            return null;
        }
        if (str_contains($path, '..')) {
            return null;
        }

        return $path;
    }

    private static function ensureDirectory(string $dir): void
    {
        if (! is_dir($dir)) {
            mkdir($dir, 0755, true);
        }
    }

    /**
     * Konversi gambar ke WebP (GD, buang EXIF, batasi dimensi maksimal).
     */
    private static function writeWebp(
        string $realPath,
        string $mime,
        string $destinationPath,
        int $maxDim,
        int $quality,
    ): void {
        $image = match ($mime) {
            'image/jpeg' => @imagecreatefromjpeg($realPath),
            'image/png' => @imagecreatefrompng($realPath),
            'image/webp' => @imagecreatefromwebp($realPath),
            default => null,
        };

        if (! $image) {
            file_put_contents($destinationPath, file_get_contents($realPath));

            return;
        }

        // Pertahankan transparansi PNG/WebP
        imagepalettetotruecolor($image);
        imagealphablending($image, true);
        imagesavealpha($image, true);

        $w = imagesx($image);
        $h = imagesy($image);
        if ($w > $maxDim || $h > $maxDim) {
            $scale = min($maxDim / $w, $maxDim / $h);
            $newW = max(1, (int) round($w * $scale));
            $newH = max(1, (int) round($h * $scale));
            $resized = imagecreatetruecolor($newW, $newH);
            imagealphablending($resized, false);
            imagesavealpha($resized, true);
            imagecopyresampled($resized, $image, 0, 0, 0, 0, $newW, $newH, $w, $h);
            imagedestroy($image);
            $image = $resized;
        }

        imagewebp($image, $destinationPath, $quality);
        imagedestroy($image);
    }
}
