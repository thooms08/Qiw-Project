<?php

namespace App\Console\Commands;

use App\Models\AdditionalProof;
use App\Models\OrderProof;
use App\Models\RegistrationFile;
use App\Models\Service;
use App\Models\User;
use App\Support\MediaStorage;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

/**
 * Pindahkan berkas foto lama ke struktur penyimpanan baru (Butir 5):
 * - Privat -> backend/storage/app/private/assets/{jenis}/...
 * - Publik -> backend/public/uploads/{services|partner-proofs}/...
 */
class MigrateMediaStorageCommand extends Command
{
    protected $signature = 'qiw:migrate-media {--dry-run : Tampilkan rencana tanpa memindahkan berkas}';

    protected $description = 'Pindahkan media lama ke struktur penyimpanan privat (storage/app/private/assets) dan publik (public/uploads)';

    public function handle(): int
    {
        $dryRun = (bool) $this->option('dry-run');
        $moved = 0;
        $skipped = 0;

        // 1. Foto profil (users.photo_path -> assets/profiles/...)
        User::whereNotNull('photo_path')->chunkById(100, function ($users) use ($dryRun, &$moved, &$skipped) {
            foreach ($users as $user) {
                $old = $user->photo_path;
                if (str_starts_with($old, 'assets/profiles/')) {
                    continue;
                }
                if (! Storage::disk('local')->exists($old)) {
                    $skipped++;
                    continue;
                }
                $new = 'assets/profiles/'.basename($old);
                if (! $dryRun) {
                    Storage::disk('local')->move($old, $new);
                    $user->update(['photo_path' => $new]);
                }
                $moved++;
            }
        });

        // 2. Berkas registrasi Mitra
        RegistrationFile::with('registration')->chunkById(100, function ($files) use ($dryRun, &$moved, &$skipped) {
            foreach ($files as $file) {
                $old = $file->path;
                if ($file->kind === 'proof_photo') {
                    if (MediaStorage::isPublicUpload($old)) {
                        continue;
                    }
                    if (! Storage::disk('local')->exists($old)) {
                        $skipped++;
                        continue;
                    }
                    $userId = $file->registration?->user_id ?? $file->registration_id;
                    $rel = "uploads/partner-proofs/{$userId}/".basename($old);
                    if (! $dryRun) {
                        $dest = public_path($rel);
                        if (! is_dir(dirname($dest))) {
                            mkdir(dirname($dest), 0755, true);
                        }
                        copy(Storage::disk('local')->path($old), $dest);
                        Storage::disk('local')->delete($old);
                        $file->update(['path' => '/'.$rel]);
                    }
                    $moved++;
                    continue;
                }

                $sub = match ($file->kind) {
                    'ktp' => "assets/ktp/{$file->registration_id}",
                    'selfie' => "assets/selfie/{$file->registration_id}",
                    'certificate' => "assets/certificates/{$file->registration_id}",
                    'proof_video' => "assets/proof-videos/{$file->registration_id}",
                    default => "assets/misc/{$file->registration_id}",
                };
                if (str_starts_with($old, $sub.'/')) {
                    continue;
                }
                if (! Storage::disk('local')->exists($old)) {
                    $skipped++;
                    continue;
                }
                $new = $sub.'/'.basename($old);
                if (! $dryRun) {
                    Storage::disk('local')->move($old, $new);
                    $file->update(['path' => $new]);
                }
                $moved++;
            }
        });

        // 3. Bukti tambahan Mitra
        AdditionalProof::chunkById(100, function ($proofs) use ($dryRun, &$moved, &$skipped) {
            foreach ($proofs as $proof) {
                $old = $proof->path;
                if ($proof->kind === 'proof_photo') {
                    if (MediaStorage::isPublicUpload($old)) {
                        continue;
                    }
                    if (! Storage::disk('local')->exists($old)) {
                        $skipped++;
                        continue;
                    }
                    $rel = "uploads/partner-proofs/{$proof->user_id}/".basename($old);
                    if (! $dryRun) {
                        $dest = public_path($rel);
                        if (! is_dir(dirname($dest))) {
                            mkdir(dirname($dest), 0755, true);
                        }
                        copy(Storage::disk('local')->path($old), $dest);
                        Storage::disk('local')->delete($old);
                        $proof->update(['path' => '/'.$rel]);
                    }
                    $moved++;
                    continue;
                }

                $sub = $proof->kind === 'certificate'
                    ? "assets/certificates/{$proof->user_id}"
                    : "assets/proof-videos/{$proof->user_id}";
                if (str_starts_with($old, $sub.'/')) {
                    continue;
                }
                if (! Storage::disk('local')->exists($old)) {
                    $skipped++;
                    continue;
                }
                $new = $sub.'/'.basename($old);
                if (! $dryRun) {
                    Storage::disk('local')->move($old, $new);
                    $proof->update(['path' => $new]);
                }
                $moved++;
            }
        });

        // 4. Foto bukti pelaksanaan order -> assets/order-proofs/...
        OrderProof::chunkById(100, function ($proofs) use ($dryRun, &$moved, &$skipped) {
            foreach ($proofs as $proof) {
                $old = $proof->path;
                if (str_starts_with($old, 'assets/order-proofs/')) {
                    continue;
                }
                if (! Storage::disk('local')->exists($old)) {
                    $skipped++;
                    continue;
                }
                $new = 'assets/'.ltrim($old, '/');
                if (! $dryRun) {
                    Storage::disk('local')->move($old, $new);
                    $proof->update(['path' => $new]);
                }
                $moved++;
            }
        });

        // 5. Foto layanan katalog -> backend/public/uploads/services/{id}/...
        Service::whereNotNull('photos')->chunkById(100, function ($services) use ($dryRun, &$moved, &$skipped) {
            foreach ($services as $service) {
                $photos = is_array($service->photos) ? $service->photos : [];
                $changed = false;
                $updated = [];
                foreach ($photos as $photo) {
                    if (! is_string($photo)) {
                        continue;
                    }
                    $parsedPath = parse_url($photo, PHP_URL_PATH) ?: $photo;
                    if (str_starts_with($parsedPath, '/storage/')) {
                        $legacyRel = ltrim(substr($parsedPath, strlen('/storage/')), '/');
                        if ($legacyRel !== '' && Storage::disk('public')->exists($legacyRel)) {
                            $rel = "uploads/services/{$service->id}/".basename($legacyRel);
                            if (! $dryRun) {
                                $dest = public_path($rel);
                                if (! is_dir(dirname($dest))) {
                                    mkdir(dirname($dest), 0755, true);
                                }
                                copy(Storage::disk('public')->path($legacyRel), $dest);
                                Storage::disk('public')->delete($legacyRel);
                            }
                            $updated[] = '/'.$rel;
                            $changed = true;
                            $moved++;
                            continue;
                        }
                        $skipped++;
                    }
                    $updated[] = $photo;
                }
                if ($changed && ! $dryRun) {
                    $service->update(['photos' => $updated]);
                }
            }
        });

        $prefix = $dryRun ? '[DRY-RUN] ' : '';
        $this->info("{$prefix}Selesai: {$moved} berkas dipindahkan, {$skipped} berkas lama tidak ditemukan di disk (dibiarkan aman dengan fallback).");

        return self::SUCCESS;
    }
}
