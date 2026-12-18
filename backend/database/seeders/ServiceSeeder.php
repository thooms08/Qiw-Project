<?php

namespace Database\Seeders;

use App\Models\Service;
use App\Models\ServiceType;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/**
 * Seeder layanan katalog untuk 2 Mitra default.
 * Tidak membuat akun Customer ataupun ulasan dummy.
 */
class ServiceSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Layanan per mitra. partner menunjuk email akun dari PartnerSeeder.
     *
     * @var array<int, array<string, mixed>>
     */
    private array $services = [
        [
            'partner' => 'slamet@qiw.test',
            'type' => 'kuli-bangunan',
            'items' => [
                [
                    'title' => 'Pekerja Bangunan Rumah 2 Lantai',
                    'price' => 180000,
                    'unit' => 'day',
                    'min' => 1,
                    'featured' => true,
                    'views' => 1840,
                    'desc' => 'Tenaga bangunan berpengalaman untuk pembangunan rumah, kontrakan, dan sekolah. Rapi, kuat, dan tepat waktu. Termasuk kerja cor, pasang bata, dan finishing dasar.'
                ],
                [
                    'title' => 'Pasang Bata & Plester Dinding',
                    'price' => 32000,
                    'unit' => 'hour',
                    'min' => 4,
                    'featured' => false,
                    'views' => 640,
                    'desc' => 'Spesialis pasang bata merah dan plester dinding untuk renovasi ringan maupun pembangunan baru. Hasil rata dan kokoh.'
                ],
                [
                    'title' => 'Bongkar Pasang Keramik Lantai',
                    'price' => 1500,
                    'unit' => 'minute',
                    'min' => 60,
                    'featured' => false,
                    'views' => 310,
                    'desc' => 'Bongkar keramik lama dan pasang keramik baru untuk lantai rumah dan kamar mandi. Bekerja cepat dengan alat lengkap.'
                ],
            ],
        ],
        [
            'partner' => 'dewi@qiw.test',
            'type' => 'perawatan-pelayanan',
            'items' => [
                [
                    'title' => 'Makeup Pengantin & Wisuda',
                    'price' => 3750,
                    'unit' => 'minute',
                    'min' => 90,
                    'featured' => true,
                    'views' => 3210,
                    'desc' => 'Tata rias pengantin, wisuda, dan acara formal. Konsultasi konsep dulu, hasil natural atau bold sesuai keinginan.'
                ],
                [
                    'title' => 'Makeup Party & Photo Session',
                    'price' => 200000,
                    'unit' => 'hour',
                    'min' => 2,
                    'featured' => false,
                    'views' => 1340,
                    'desc' => 'Dandan untuk pesta, ulang tahun, dan sesi foto. Termasuk hair do dasar dan touch up.'
                ],
                [
                    'title' => 'Dekorasi Ruang Acara Kecil',
                    'price' => 130000,
                    'unit' => 'hour',
                    'min' => 3,
                    'featured' => false,
                    'views' => 520,
                    'desc' => 'Dekorasi ruang untuk arisan, pengajian, dan ulang tahun keluarga. Konsep minimalis sampai elegan.'
                ],
            ],
        ],
    ];

    public function run(): void
    {
        foreach ($this->services as $group) {
            $partner = User::where('email', $group['partner'])->first();
            $type = ServiceType::where('slug', $group['type'])->first();
            if (! $partner || ! $type) {
                $this->command?->warn("Lewati grup {$group['partner']}: partner/jenis tidak ditemukan.");

                continue;
            }

            foreach ($group['items'] as $item) {
                $slug = Str::slug($item['title']);

                $service = Service::updateOrCreate(
                    ['slug' => $slug],
                    [
                        'user_id' => $partner->id,
                        'service_type_id' => $type->id,
                        'title' => $item['title'],
                        'description' => $item['desc'],
                        'area' => 'Yogyakarta, Sleman, Bantul, dan sekitarnya',
                        'price_amount' => $item['price'],
                        'price_unit' => $item['unit'],
                        'min_duration' => $item['min'],
                        'photos' => array_map(
                            fn($p) => "https://picsum.photos/seed/svc-{$slug}-{$p}/640/480",
                            range(0, random_int(2, 4))
                        ),
                        'video_url' => $item['featured'] ? 'https://www.w3schools.com/html/mov_bbb.mp4' : null,
                        'is_featured' => $item['featured'],
                        'views_count' => $item['views'],
                        'is_published' => true,
                    ]
                );

                $service->refreshRatingAggregates();
            }
        }

        $this->command?->info('Layanan katalog: seed selesai (tanpa customer dummy).');
    }
}
