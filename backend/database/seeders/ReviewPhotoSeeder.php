<?php

namespace Database\Seeders;

use App\Models\Review;
use App\Models\Service;
use Illuminate\Database\Seeder;

/**
 * Menambahkan foto bukti pada sebagian ulasan contoh.
 * Idempoten: aman dijalankan berulang, dan tidak menyentuh data layanan.
 * Maksimal 3 ulasan berfoto per layanan (yang diprioritaskan tampil di detail layanan).
 */
class ReviewPhotoSeeder extends Seeder
{
    /** Foto lokal per jenis layanan (public/images/services). */
    private const TYPE_IMAGES = [
        'kuli-bangunan' => '/images/services/kuli-bangunan.jpg',
        'kuli-angkut' => '/images/services/kuli-angkut.jpg',
        'kuli-serabutan' => '/images/services/kuli-serabutan.jpg',
        'perawatan-pelayanan' => '/images/services/perawatan-pelayanan.jpg',
        'supir-kendaraan' => '/images/services/supir-kendaraan.jpg',
        'servis-elektronik-mesin' => '/images/services/servis-elektronik-mesin.jpg',
        'kesehatan-pelayanan' => '/images/services/kesehatan-pelayanan.jpg',
        'teknologi-pemrograman' => '/images/services/teknologi-pemrograman.svg',
        'manajemen-akuntansi' => '/images/services/manajemen-akuntansi.svg',
    ];

    public function run(): void
    {
        $updated = 0;

        Service::query()->with('serviceType')->each(function (Service $service) use (&$updated) {
            $typeSlug = $service->serviceType?->slug;
            $image = self::TYPE_IMAGES[$typeSlug] ?? null;
            if (! $image) {
                return;
            }

            $pool = array_values(array_unique(array_filter(array_merge(
                [$image],
                collect($service->photos ?? [])
                    ->filter(fn ($p) => is_string($p) && str_starts_with($p, '/images/'))
                    ->all()
            ))));

            // Reset dulu agar hasil deterministik pada eksekusi ulang
            Review::where('service_id', $service->id)->update(['photos' => null]);

            $candidates = Review::where('service_id', $service->id)
                ->where('rating', '>=', 4)
                ->whereNotNull('comment')
                ->orderByDesc('rating')
                ->orderBy('id')
                ->limit(3)
                ->get();

            foreach ($candidates as $i => $review) {
                $photos = [$pool[$i % count($pool)]];
                if ($i === 0 && count($pool) > 1) {
                    $photos[] = $pool[1];
                }
                $review->update(['photos' => array_values(array_unique($photos))]);
                $updated++;
            }
        });

        $this->command?->info("Foto ulasan: {$updated} ulasan berfoto di-seed.");
    }
}
