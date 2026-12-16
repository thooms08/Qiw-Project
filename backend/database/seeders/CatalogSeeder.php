<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\ServiceType;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

/**
 * Seeder kategori & jenis layanan sesuai tingkat risiko.
 */
class CatalogSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Definisi kategori + jenis layanan.
     *
     * @var array<int, array{category: array<string, mixed>, types: array<int, array{slug: string, name: string, icon: string}>}>
     */
    private array $catalog = [
        [
            'category' => [
                'name' => 'Kategori Umum',
                'slug' => 'umum',
                'description' => 'Jasa kerja harian skala rumahan atau proyek biasa dengan risiko rendah.',
                'risk_level' => 'low',
                'requires_admin_verification' => false,
                'min_photos' => 3,
                'min_videos' => 1,
                'min_certificates' => 0,
                'sort_order' => 1,
            ],
            'types' => [
                ['slug' => 'kuli-bangunan', 'name' => 'Kuli Bangunan', 'icon' => 'hard-hat'],
                ['slug' => 'kuli-serabutan', 'name' => 'Kuli Serabutan', 'icon' => 'shovel'],
                ['slug' => 'kuli-angkut', 'name' => 'Kuli Angkut', 'icon' => 'package'],
            ],
        ],
        [
            'category' => [
                'name' => 'Kategori Menengah',
                'slug' => 'menengah',
                'description' => 'Jasa yang butuh keterampilan khusus dengan risiko menengah. Mitra tervalidasi admin.',
                'risk_level' => 'medium',
                'requires_admin_verification' => true,
                'min_photos' => 4,
                'min_videos' => 1,
                'min_certificates' => 1,
                'sort_order' => 2,
            ],
            'types' => [
                ['slug' => 'perawatan-pelayanan', 'name' => 'Perawatan & Pelayanan', 'icon' => 'sparkles'],
                ['slug' => 'supir-kendaraan', 'name' => 'Supir Kendaraan', 'icon' => 'car'],
                ['slug' => 'servis-elektronik-mesin', 'name' => 'Servis Elektronik & Mesin', 'icon' => 'wrench'],
            ],
        ],
        [
            'category' => [
                'name' => 'Kategori Berisiko Tinggi',
                'slug' => 'berisiko-tinggi',
                'description' => 'Jasa dengan risiko tinggi yang menyangkut kesehatan dan teknologi manufaktur. Mitra tervalidasi admin.',
                'risk_level' => 'high',
                'requires_admin_verification' => true,
                'min_photos' => 5,
                'min_videos' => 2,
                'min_certificates' => 2,
                'sort_order' => 3,
            ],
            'types' => [
                ['slug' => 'kesehatan-pelayanan', 'name' => 'Kesehatan & Pelayanan', 'icon' => 'heart-pulse'],
                ['slug' => 'teknologi-manufaktur', 'name' => 'Teknologi dan Manufaktur', 'icon' => 'laptop'],
            ],
        ],
    ];

    public function run(): void
    {
        foreach ($this->catalog as $entry) {
            $category = Category::updateOrCreate(
                ['slug' => $entry['category']['slug']],
                $entry['category']
            );

            foreach ($entry['types'] as $index => $type) {
                ServiceType::updateOrCreate(
                    ['slug' => $type['slug']],
                    [
                        'category_id' => $category->id,
                        'name' => $type['name'],
                        'icon' => $type['icon'],
                        'description' => "Jasa {$type['name']} profesional dan tervalidasi.",
                        'sort_order' => $index,
                        'is_active' => true,
                    ]
                );
            }
        }

        // Butir 2: pastikan jenis Manajemen & Akuntansi nonaktif dan bersihkan layanan dummy yang tidak punya order
        $removed = ServiceType::where('slug', 'manajemen-akuntansi')->first();
        if ($removed) {
            $removed->update(['is_active' => false]);
            \App\Models\Service::where('service_type_id', $removed->id)
                ->whereDoesntHave('reviews')
                ->whereNotIn('id', \App\Models\Order::select('service_id')->whereNotNull('service_id'))
                ->delete();
        }

        $this->command?->info('Kategori & jenis layanan: seed selesai.');
    }
}
