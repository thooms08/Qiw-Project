<?php

namespace Database\Seeders;

use App\Enums\Role;
use App\Models\Review;
use App\Models\Service;
use App\Models\ServiceType;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * Seeder layanan katalog, ulasan, dan akun customer dummy.
 */
class ServiceSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Layanan per mitra. partnerEmail menunjuk akun seeder PartnerSeeder.
     * Mitra berstatus pending tetap di-seed untuk membuktikan layanan
     * mereka tidak muncul di katalog.
     *
     * @var array<int, array<string, mixed>>
     */
    private array $services = [
        [
            'partner' => 'slamet@qiw.test', 'type' => 'kuli-bangunan',
            'items' => [
                ['title' => 'Pekerja Bangunan Rumah 2 Lantai', 'price' => 180000, 'unit' => 'day', 'min' => 1, 'featured' => true, 'views' => 1840,
                    'desc' => 'Tenaga bangunan berpengalaman untuk pembangunan rumah, kontrakan, dan sekolah. Rapi, kuat, dan tepat waktu. Termasuk kerja cor, pasang bata, dan finishing dasar.'],
                ['title' => 'Pasang Bata & Plester Dinding', 'price' => 32000, 'unit' => 'hour', 'min' => 4, 'featured' => false, 'views' => 640,
                    'desc' => 'Spesialis pasang bata merah dan plester dinding untuk renovasi ringan maupun pembangunan baru. Hasil rata dan kokoh.'],
                ['title' => 'Bongkar Pasang Keramik Lantai', 'price' => 1500, 'unit' => 'minute', 'min' => 60, 'featured' => false, 'views' => 310,
                    'desc' => 'Bongkar keramik lama dan pasang keramik baru untuk lantai rumah dan kamar mandi. Bekerja cepat dengan alat lengkap.'],
            ],
        ],
        [
            'partner' => 'parto@qiw.test', 'type' => 'kuli-bangunan',
            'items' => [
                ['title' => 'Tenaga Cor Dak & Pondasi', 'price' => 200000, 'unit' => 'day', 'min' => 1, 'featured' => false, 'views' => 910,
                    'desc' => 'Pekerja cor dak, pondasi batu kali, dan sloof. Berpengalaman proyek rumah tinggal dan ruko kecil.'],
                ['title' => 'Renovasi Atap Bocor', 'price' => 35000, 'unit' => 'hour', 'min' => 3, 'featured' => false, 'views' => 780,
                    'desc' => 'Perbaikan atap bocor, ganti genteng, dan rapih talang. Cocok untuk perbaikan mendadak musim hujan.'],
                ['title' => 'Bantu Proyek Sekolah Swasta', 'price' => 165000, 'unit' => 'day', 'min' => 2, 'featured' => false, 'views' => 260,
                    'desc' => 'Tenaga bantu proyek pembangunan sekolah dan kantor. Siap kerja tim, disiplin, dan mengikuti arahan mandor.'],
            ],
        ],
        [
            'partner' => 'bambang@qiw.test', 'type' => 'kuli-angkut',
            'items' => [
                ['title' => 'Angkut Barang Pasar Harian', 'price' => 45000, 'unit' => 'hour', 'min' => 2, 'featured' => true, 'views' => 1520,
                    'desc' => 'Bantu angkut barang di pasar mulai dari sayur, sembako, sampai alat dagang. Kuat dan hafal lorong pasar.'],
                ['title' => 'Pindahan Rumah Skala Kecil', 'price' => 1800, 'unit' => 'minute', 'min' => 90, 'featured' => false, 'views' => 990,
                    'desc' => 'Angkut barang rumah: kotak, kasur, kulkas, dan sepeda motor. Hati-hati dan bertanggung jawab.'],
                ['title' => 'Kirim Material Bangunan', 'price' => 2500, 'unit' => 'minute', 'min' => 60, 'featured' => false, 'views' => 430,
                    'desc' => 'Angkut pasir, bata, dan semen dari toko material ke lokasi kerja. Siap bongkar muat.'],
            ],
        ],
        [
            'partner' => 'joko@qiw.test', 'type' => 'kuli-serabutan',
            'items' => [
                ['title' => 'Tukang Kebun & Pemangkas Pohon', 'price' => 28000, 'unit' => 'hour', 'min' => 3, 'featured' => false, 'views' => 870,
                    'desc' => 'Rawat taman, pangkas pohon, cabut rumput, dan siram tanaman. Cocok untuk rumah pribadi dan kantor.'],
                ['title' => 'Tukang Cuci & Setrika Borongan', 'price' => 4000, 'unit' => 'minute', 'min' => 120, 'featured' => true, 'views' => 1120,
                    'desc' => 'Cuci dan setrika pakaian harian maupun borongan. Hasil rapi, wangi, dan tepat waktu.'],
                ['title' => 'Pekerja Serabutan Harian', 'price' => 110000, 'unit' => 'day', 'min' => 1, 'featured' => false, 'views' => 660,
                    'desc' => 'Serba bisa: bersih-bersih, ganti lampu, cat ulang pagar, sampai bantu hajatan. Tanya saja, hampir semua kerja ringan bisa.'],
            ],
        ],
        [
            'partner' => 'dewi@qiw.test', 'type' => 'perawatan-pelayanan',
            'items' => [
                ['title' => 'Makeup Pengantin & Wisuda', 'price' => 3750, 'unit' => 'minute', 'min' => 90, 'featured' => true, 'views' => 3210,
                    'desc' => 'Tata rias pengantin, wisuda, dan acara formal. Konsultasi konsep dulu, hasil natural atau bold sesuai keinginan.'],
                ['title' => 'Makeup Party & Photo Session', 'price' => 200000, 'unit' => 'hour', 'min' => 2, 'featured' => false, 'views' => 1340,
                    'desc' => 'Dandan untuk pesta, ulang tahun, dan sesi foto. Termasuk hair do dasar dan touch up.'],
                ['title' => 'Dekorasi Ruang Acara Kecil', 'price' => 130000, 'unit' => 'hour', 'min' => 3, 'featured' => false, 'views' => 520,
                    'desc' => 'Dekorasi ruang untuk arisan, pengajian, dan ulang tahun keluarga. Konsep minimalis sampai elegan.'],
            ],
        ],
        [
            'partner' => 'agus@qiw.test', 'type' => 'supir-kendaraan',
            'items' => [
                ['title' => 'Supir Pribadi Harian', 'price' => 175000, 'unit' => 'day', 'min' => 1, 'featured' => true, 'views' => 2210,
                    'desc' => 'Pengemudi pribadi untuk keperluan kantor dan keluarga. Jujur, tepat waktu, dan hafal jalan antar kota. Memegang SIM A dan B1 umum.'],
                ['title' => 'Antar Jemput Anak Sekolah', 'price' => 9500, 'unit' => 'hour', 'min' => 2, 'featured' => false, 'views' => 780,
                    'desc' => 'Antar jemput anak ke sekolah dan les dengan motor maupun mobil. Ramah dan sabar dengan anak.'],
                ['title' => 'Supir Motor Kurir Barang', 'price' => 6000, 'unit' => 'minute', 'min' => 60, 'featured' => false, 'views' => 640,
                    'desc' => 'Kurir barang antar kota jarak dekat. Aman, rapi, dan bisa dilacak lewat aplikasi.'],
            ],
        ],
        [
            'partner' => 'hendra@qiw.test', 'type' => 'servis-elektronik-mesin',
            'items' => [
                ['title' => 'Servis AC Cuci & Isi Freon', 'price' => 55000, 'unit' => 'hour', 'min' => 2, 'featured' => true, 'views' => 4120,
                    'desc' => 'Cuci AC, isi freon, dan perbaikan kompresor. Melayani rumah dan kantor. Alat lengkap dan bergaransi jasa.'],
                ['title' => 'Perbaikan Kulkas & Freezer', 'price' => 2800, 'unit' => 'minute', 'min' => 90, 'featured' => false, 'views' => 1180,
                    'desc' => 'Diagnosa dan perbaikan kulkas tidak dingin, bunga es, dan kompresor. Spare part orisinal.'],
                ['title' => 'Servis Kipas & Mesin Rumah Tangga', 'price' => 55000, 'unit' => 'hour', 'min' => 1, 'featured' => false, 'views' => 690,
                    'desc' => 'Perbaikan kipas angin, washing machine, dan mesin pompa air. Cek langsung ke rumah.'],
            ],
        ],
        [
            'partner' => 'siti@qiw.test', 'type' => 'perawatan-pelayanan',
            'items' => [
                ['title' => 'Perias Rias Pengantin Adat', 'price' => 5000, 'unit' => 'minute', 'min' => 120, 'featured' => false, 'views' => 120,
                    'desc' => 'Rias pengantin adat Jawa dan Sunda. Masih menunggu verifikasi admin.'],
            ],
        ],
        [
            'partner' => 'maya@qiw.test', 'type' => 'kesehatan-pelayanan',
            'items' => [
                ['title' => 'Instruktur Gym Personal Trainer', 'price' => 210000, 'unit' => 'hour', 'min' => 1, 'featured' => true, 'views' => 2860,
                    'desc' => 'Program latihan personal: penurunan berat badan, pembentukan otot, dan koreksi postur. Tersertifikasi kebugaran nasional.'],
                ['title' => 'Instruktur Yoga Kelas Privat', 'price' => 3600, 'unit' => 'minute', 'min' => 60, 'featured' => false, 'views' => 1440,
                    'desc' => 'Kelas yoga privat untuk pemula sampai menengah: pernapasan, kelincahan, dan relaksasi. Bisa di rumah.'],
                ['title' => 'Pijat Refleksi & Terapi Urut', 'price' => 2000, 'unit' => 'minute', 'min' => 45, 'featured' => false, 'views' => 2050,
                    'desc' => 'Pijat refleksi kaki dan urut tradisional untuk pegal, capek, dan pemulihan setelah kerja. Bersertifikat terapis.'],
            ],
        ],
        [
            'partner' => 'rizky@qiw.test', 'type' => 'teknologi-pemrograman',
            'items' => [
                ['title' => 'Servis CCTV Pasang & Perbaikan', 'price' => 85000, 'unit' => 'hour', 'min' => 2, 'featured' => true, 'views' => 3320,
                    'desc' => 'Pasang CCTV baru, perbaikan kamera mati, dan setting remote akses lewat HP. Untuk rumah, toko, dan gudang.'],
                ['title' => 'Perbaikan Laptop & Instalasi Ulang', 'price' => 2500, 'unit' => 'minute', 'min' => 60, 'featured' => false, 'views' => 1950,
                    'desc' => 'Instal ulang Windows, upgrade SSD dan RAM, serta perbaikan laptop mati total. Data dijamin aman.'],
                ['title' => 'Servis Handphone & Ganti LCD', 'price' => 3000, 'unit' => 'minute', 'min' => 45, 'featured' => false, 'views' => 2460,
                    'desc' => 'Ganti LCD, baterai, dan perbaikan mesin HP semua merek. Garansi jasa 30 hari.'],
            ],
        ],
        [
            'partner' => 'andi@qiw.test', 'type' => 'teknologi-pemrograman',
            'items' => [
                ['title' => 'Pembuatan Website Company Profile', 'price' => 950000, 'unit' => 'day', 'min' => 3, 'featured' => false, 'views' => 90,
                    'desc' => 'Jasa pembuatan website profil perusahaan. Masih menunggu verifikasi admin.'],
            ],
        ],
        [
            'partner' => 'hartono@qiw.test', 'type' => 'manajemen-akuntansi',
            'items' => [
                ['title' => 'Akuntan Paruh Waktu UMKM', 'price' => 3500, 'unit' => 'minute', 'min' => 120, 'featured' => true, 'views' => 1780,
                    'desc' => 'Pencatatan transaksi, rekonsiliasi bank, dan laporan keuangan bulanan untuk UMKM. Laporan rapi siap pajak.'],
                ['title' => 'Penyusunan Berkas Pajak UMKM', 'price' => 260000, 'unit' => 'hour', 'min' => 3, 'featured' => false, 'views' => 830,
                    'desc' => 'Susun SPT tahunan, laporan rugi laba, dan konsultasi kewajiban pajak usaha kecil.'],
                ['title' => 'Konsultan Bisnis & Perizinan', 'price' => 1200000, 'unit' => 'day', 'min' => 1, 'featured' => false, 'views' => 640,
                    'desc' => 'Pendampingan pengurusan NIB, izin usaha, dan penyusunan rencana bisnis untuk usaha baru.'],
            ],
        ],
        [
            'partner' => 'joko@qiw.test', 'type' => 'kuli-serabutan',
            'items' => [
                ['title' => 'Perawatan Makam & Pengguburan', 'price' => 24000, 'unit' => 'hour', 'min' => 3, 'featured' => false, 'views' => 410,
                    'desc' => 'Rawat makam, bersihkan rumput, dan bantu keperluan pengguburan dengan hormat dan tenang.'],
            ],
        ],
    ];

    /** Komentar ulasan (positif & sedikit kritis, realistis). */
    private array $reviewComments = [
        ['rating' => 5, 'comment' => 'Kerjanya rapi dan cepat sekali. Ramah juga. Recommended banget.'],
        ['rating' => 5, 'comment' => 'Sudah langganan, tiap kali butuh selalu tepat waktu dan hasilnya memuaskan.'],
        ['rating' => 4, 'comment' => 'Bagus, datang sedikit molor tapi hasil kerjanya tidak mengecewakan.'],
        ['rating' => 5, 'comment' => 'Komunikasi enak, harga jujur, dan pekerjaan selesai lebih cepat dari perkiraan.'],
        ['rating' => 4, 'comment' => 'Pelayanan oke. Harga sesuai dengan kualitas.'],
        ['rating' => 5, 'comment' => 'Profesional dan detail. Langsung beres dalam satu kali datang.'],
        ['rating' => 3, 'comment' => 'Cukup lumayan, tapi hasil akhirnya perlu saya rapikan sedikit sendiri.'],
        ['rating' => 4, 'comment' => 'Mantap, sabar menjawab pertanyaan saya yang banyak.'],
    ];

    public function run(): void
    {
        $customers = $this->seedCustomers();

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
                            fn ($p) => "https://picsum.photos/seed/svc-{$slug}-{$p}/640/480",
                            range(0, random_int(2, 4))
                        ),
                        'video_url' => $item['featured'] ? 'https://www.w3schools.com/html/mov_bbb.mp4' : null,
                        'is_featured' => $item['featured'],
                        'views_count' => $item['views'],
                        'is_published' => true,
                    ]
                );

                // Ulasan (idempoten: hapus dulu ulasan lama)
                Review::where('service_id', $service->id)->delete();
                $reviewCount = $item['featured'] ? random_int(4, 6) : random_int(2, 5);
                $usedCustomers = $customers->shuffle()->take($reviewCount);
                foreach ($usedCustomers as $customer) {
                    $template = $this->reviewComments[array_rand($this->reviewComments)];
                    // Layanan unggulan dijamin bagus rata-ratanya
                    $rating = $item['featured'] ? max(4, $template['rating']) : $template['rating'];
                    Review::create([
                        'service_id' => $service->id,
                        'user_id' => $customer->id,
                        'rating' => $rating,
                        'comment' => $template['comment'],
                        'created_at' => now()->subDays(random_int(1, 90)),
                    ]);
                }
                $service->refreshRatingAggregates();
            }
        }

        $this->command?->info('Layanan, ulasan, dan customer dummy: seed selesai.');
    }

    /**
     * Akun customer dummy untuk ulasan dan uji coba login.
     *
     * @return Collection<int, User>
     */
    private function seedCustomers()
    {
        $names = [
            'customer@qiw.test' => 'Budi Santoso',
            'ratna@qiw.test' => 'Ratna Kumala',
            'dimas@qiw.test' => 'Dimas Prakoso',
            'laras@qiw.test' => 'Laras Widuri',
            'farhan@qiw.test' => 'Farhan Maulana',
        ];

        $users = collect();
        foreach ($names as $email => $name) {
            $users->push(User::updateOrCreate(
                ['email' => $email],
                [
                    'name' => $name,
                    'password' => Hash::make('password'),
                    'role' => Role::Customer,
                    'email_verified_at' => now(),
                ]
            ));
        }

        return $users;
    }
}
