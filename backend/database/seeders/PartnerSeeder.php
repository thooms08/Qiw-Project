<?php

namespace Database\Seeders;

use App\Enums\Role;
use App\Models\PartnerCertificate;
use App\Models\PartnerMedia;
use App\Models\PartnerProfile;
use App\Models\PartnerRegistration;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

/**
 * Seeder mitra: akun user + profil, media bukti, sertifikasi,
 * dan status verifikasi.
 *
 * KEBIJAKAN: sejak tahap register, SEMUA tingkat (termasuk Umum)
 * wajib diverifikasi admin. Mitra dummy di sini berstatus verified
 * karena diasumsikan SUDAH lulus peninjauan admin sebelumnya
 * (agar katalog & chat dari tahap sebelumnya tetap berjalan).
 * Tidak ada mekanisme persetujuan otomatis di alur register.
 */
class PartnerSeeder extends Seeder
{
    use WithoutModelEvents;

    /** Gambar publik yang stabil untuk foto profil & bukti. */
    private function photo(string $seed): string
    {
        return "https://picsum.photos/seed/{$seed}/640/480";
    }

    private function avatar(int $img): string
    {
        return "https://i.pravatar.cc/300?img={$img}";
    }

    /** Video contoh publik (durasi >= 15 detik). */
    private function videoUrls(): array
    {
        return [
            'https://www.w3schools.com/html/mov_bbb.mp4',
            'https://www.w3schools.com/html/movie.mp4',
        ];
    }

    /**
     * Definisi mitra.
     *
     * @var array<int, array<string, mixed>>
     */
    private array $partners = [
        // Kategori umum: otomatis terverifikasi
        ['name' => 'Slamet Riyadi',    'email' => 'slamet@qiw.test',   'img' => 12, 'city' => 'Kota Yogyakarta', 'lat' => -7.7956, 'lng' => 110.3695, 'exp' => 8,  'jobs' => 126],
        ['name' => 'Bambang Kurniawan', 'email' => 'bambang@qiw.test',  'img' => 33, 'city' => 'Sleman',           'lat' => -7.7295, 'lng' => 110.3865, 'exp' => 5,  'jobs' => 84],
        ['name' => 'Joko Susilo',      'email' => 'joko@qiw.test',     'img' => 51, 'city' => 'Bantul',           'lat' => -7.8884, 'lng' => 110.3283, 'exp' => 3,  'jobs' => 41],
        ['name' => 'Parto Wijaya',     'email' => 'parto@qiw.test',    'img' => 60, 'city' => 'Sleman',           'lat' => -7.7596, 'lng' => 110.4177, 'exp' => 10, 'jobs' => 158],

        // Kategori menengah: semua disetujui admin
        ['name' => 'Dewi Lestari',     'email' => 'dewi@qiw.test',     'img' => 44, 'city' => 'Kota Yogyakarta', 'lat' => -7.7812, 'lng' => 110.3634, 'exp' => 6,  'jobs' => 203],
        ['name' => 'Agus Prasetyo',    'email' => 'agus@qiw.test',     'img' => 15, 'city' => 'Kota Yogyakarta', 'lat' => -7.8104, 'lng' => 110.3542, 'exp' => 12, 'jobs' => 310],
        ['name' => 'Hendra Gunawan',   'email' => 'hendra@qiw.test',   'img' => 68, 'city' => 'Sleman',           'lat' => -7.7123, 'lng' => 110.4210, 'exp' => 9,  'jobs' => 174],
        ['name' => 'Siti Rahmawati',   'email' => 'siti@qiw.test',     'img' => 47, 'city' => 'Kota Yogyakarta', 'lat' => -7.7982, 'lng' => 110.3762, 'exp' => 4,  'jobs' => 57],

        // Kategori tinggi: semua disetujui admin
        ['name' => 'Maya Anggraini',   'email' => 'maya@qiw.test',     'img' => 32, 'city' => 'Sleman',           'lat' => -7.7712, 'lng' => 110.3990, 'exp' => 7,  'jobs' => 92],
        ['name' => 'Rizky Pratama',    'email' => 'rizky@qiw.test',    'img' => 11, 'city' => 'Sleman',           'lat' => -7.7463, 'lng' => 110.4265, 'exp' => 5,  'jobs' => 118],
        ['name' => 'Budi Hartono',     'email' => 'hartono@qiw.test',  'img' => 59, 'city' => 'Bantul',           'lat' => -7.8250, 'lng' => 110.3400, 'exp' => 11, 'jobs' => 137],
        ['name' => 'Andi Saputra',     'email' => 'andi@qiw.test',     'img' => 14, 'city' => 'Kota Yogyakarta', 'lat' => -7.7648, 'lng' => 110.4065, 'exp' => 2,  'jobs' => 19],
    ];

    public function run(): void
    {
        $videos = $this->videoUrls();

        foreach ($this->partners as $index => $data) {
            $user = User::updateOrCreate(
                ['email' => $data['email']],
                [
                    'name' => $data['name'],
                    'password' => Hash::make('password'),
                    'role' => Role::Partner,
                    'email_verified_at' => now(),
                ]
            );

            PartnerProfile::updateOrCreate(
                ['user_id' => $user->id],
                [
                    'bio' => "Mitra QIW {$data['name']}, berpengalaman {$data['exp']} tahun di bidangnya. Melayani area {$data['city']} dan sekitarnya dengan penuh tanggung jawab.",
                    'address' => 'Jl. Kebenaran No. '.($index + 2).", {$data['city']}",
                    'city' => $data['city'],
                    'latitude' => $data['lat'],
                    'longitude' => $data['lng'],
                    'photo_url' => $this->avatar($data['img']),
                    'experience_years' => $data['exp'],
                    'completed_jobs' => $data['jobs'],
                    'verification_status' => 'verified',
                    'verified_at' => now()->subDays(random_int(10, 200)),
                ]
            );

            // PartnerRegistration harus approved agar guard di frontend bisa masuk area mitra.
            PartnerRegistration::updateOrCreate(
                ['user_id' => $user->id],
                [
                    'status' => 'approved',
                    'nik_encrypted' => PartnerRegistration::encryptNik('SEED-'.$user->id),
                    'nik_hash' => PartnerRegistration::nikHash('SEED-'.$user->id),
                    'full_name' => $data['name'],
                    'submitted_at' => now()->subDays(30),
                    'reviewed_at' => now()->subDays(25),
                ]
            );

            // Bersihkan media & sertifikat lama supaya seeder aman dijalankan ulang
            PartnerMedia::where('user_id', $user->id)->delete();
            PartnerCertificate::where('user_id', $user->id)->delete();

            // Kategori umum butuh minimal 3 foto + 1 video.
            // Menengah: 4 foto + 1 video. Tinggi: 5 foto + 2 video.
            $photoCount = match (true) {
                $index < 4 => 3,
                $index < 8 => 4,
                default => 5,
            };
            $videoCount = $index < 8 ? 1 : 2;

            for ($p = 0; $p < $photoCount; $p++) {
                PartnerMedia::create([
                    'user_id' => $user->id,
                    'type' => 'photo',
                    'url' => $this->photo("mitra-{$index}-{$p}"),
                ]);
            }

            for ($v = 0; $v < $videoCount; $v++) {
                PartnerMedia::create([
                    'user_id' => $user->id,
                    'type' => 'video',
                    'url' => $videos[$v % count($videos)],
                    'duration_seconds' => random_int(15, 40),
                ]);
            }

            // Sertifikasi untuk kategori menengah (1) dan tinggi (2)
            $certCount = $index < 4 ? 0 : ($index < 8 ? 1 : 2);
            $certTitles = [
                ['title' => 'Sertifikat Keahlian Bersertifikat BNSP', 'description' => 'Terbit 2023, masih berlaku.'],
                ['title' => 'SIM A dan Surat Keterangan Pengalaman Kerja', 'description' => 'SIM aktif hingga 2028.'],
            ];
            for ($c = 0; $c < $certCount; $c++) {
                PartnerCertificate::create([
                    'user_id' => $user->id,
                    'title' => $certTitles[$c]['title'],
                    'url' => $this->photo("sertif-{$index}-{$c}"),
                    'description' => $certTitles[$c]['description'],
                ]);
            }
        }

        $this->command?->info('Mitra: seed selesai ('.count($this->partners).' mitra).');
    }
}
