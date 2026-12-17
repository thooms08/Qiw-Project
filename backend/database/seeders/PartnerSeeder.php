<?php

namespace Database\Seeders;

use App\Enums\Role;
use App\Models\PartnerCertificate;
use App\Models\PartnerMedia;
use App\Models\PartnerProfile;
use App\Models\PartnerRegistration;
use App\Models\ServiceType;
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

    /** Video contoh publik (durasi >= 15 detik). */
    private function videoUrls(): array
    {
        return [
            'https://www.w3schools.com/html/mov_bbb.mp4',
            'https://www.w3schools.com/html/movie.mp4',
        ];
    }

    /**
     * Definisi mitra default (tepat 2 Mitra terverifikasi).
     *
     * @var array<int, array<string, mixed>>
     */
    private array $partners = [
        // Kategori umum
        ['name' => 'Slamet Riyadi', 'username' => 'slamet_riyadi', 'email' => 'slamet@qiw.test', 'phone' => '6281227000101', 'gender' => 'L', 'birth_date' => '1988-05-12', 'type' => 'kuli-bangunan', 'img' => 12, 'city' => 'Kota Yogyakarta', 'regency_code' => '34.71', 'lat' => -7.7956, 'lng' => 110.3695, 'exp' => 8, 'jobs' => 126, 'status' => 'verified'],

        // Kategori menengah
        ['name' => 'Dewi Lestari', 'username' => 'dewi_lestari', 'email' => 'dewi@qiw.test', 'phone' => '6281227000105', 'gender' => 'P', 'birth_date' => '1992-07-19', 'type' => 'perawatan-pelayanan', 'img' => 44, 'city' => 'Kota Yogyakarta', 'regency_code' => '34.71', 'lat' => -7.7812, 'lng' => 110.3634, 'exp' => 6, 'jobs' => 203, 'status' => 'verified'],
    ];

    public function run(): void
    {
        $videos = $this->videoUrls();
        $serviceTypes = ServiceType::with('category')->get()->keyBy('slug');

        foreach ($this->partners as $index => $data) {
            $status = $data['status'];
            $serviceType = $serviceTypes->get($data['type']);
            $nik = '34710112058800'.str_pad((string) ($index + 1), 2, '0', STR_PAD_LEFT);
            $addressDetail = 'Jl. Kebenaran No. '.($index + 2).' RT 003/002';
            $physicalAnswers = [
                'experience_years' => $data['exp'],
                'work_mode' => 'Datang ke lokasi',
            ];
            $user = User::updateOrCreate(
                ['email' => $data['email']],
                [
                    'name' => $data['name'],
                    'display_name' => $data['name'],
                    'username' => $data['username'],
                    'phone_whatsapp' => $data['phone'],
                    'password' => Hash::make('password'),
                    'role' => Role::Partner,
                    'email_verified_at' => now(),
                ]
            );

            PartnerProfile::updateOrCreate(
                ['user_id' => $user->id],
                [
                    'legal_name' => $data['name'],
                    'birth_place' => $data['city'],
                    'birth_date' => $data['birth_date'],
                    'gender' => $data['gender'],
                    'nik_encrypted' => PartnerRegistration::encryptNik($nik),
                    'nik_hash' => PartnerRegistration::nikHash($nik),
                    'service_type' => $serviceType?->name ?? 'Tukang Bangunan',
                    'service_category' => $serviceType?->category?->name ?? 'Kategori Umum',
                    'service_category_risk' => $serviceType?->category?->risk_level ?? 'low',
                    'ktp_province_code' => '34',
                    'ktp_province_name' => 'Daerah Istimewa Yogyakarta',
                    'ktp_regency_code' => $data['regency_code'],
                    'ktp_regency_name' => $data['city'],
                    'ktp_address_detail' => $addressDetail,
                    'ktp_postal_code' => '55242',
                    'domicile_same_as_ktp' => true,
                    'domicile_province_code' => '34',
                    'domicile_province_name' => 'Daerah Istimewa Yogyakarta',
                    'domicile_regency_code' => $data['regency_code'],
                    'domicile_regency_name' => $data['city'],
                    'domicile_address_detail' => $addressDetail,
                    'domicile_postal_code' => '55242',
                    'physical_answers' => $physicalAnswers,
                    'latitude' => $data['lat'],
                    'longitude' => $data['lng'],
                    'experience_years' => $data['exp'],
                    'completed_jobs' => $data['jobs'],
                    'verification_status' => $status === 'verified' ? 'verified' : $status,
                    'verified_at' => $status === 'verified' ? now()->subDays(random_int(10, 200)) : null,
                    'rejection_reason' => $status === 'rejected'
                        ? 'Foto KTP tidak terbaku jelas. Unggah ulang foto yang tajam dan lengkap.'
                        : null,
                ]
            );

            // Pastikan registrasi wizard partner juga tersinkron agar Mitra terverifikasi bisa langsung masuk ke dasbor /partner
            PartnerRegistration::updateOrCreate(
                ['user_id' => $user->id],
                [
                    'service_type_id' => $serviceType?->id,
                    'status' => $status === 'verified' ? 'approved' : $status,
                    'nik_encrypted' => PartnerRegistration::encryptNik($nik),
                    'nik_hash' => PartnerRegistration::nikHash($nik),
                    'full_name' => $data['name'],
                    'birth_place' => $data['city'],
                    'birth_date' => $data['birth_date'],
                    'gender' => $data['gender'],
                    'ktp_province_code' => '34',
                    'ktp_province_name' => 'Daerah Istimewa Yogyakarta',
                    'ktp_regency_code' => $data['regency_code'],
                    'ktp_regency_name' => $data['city'],
                    'ktp_address_detail' => $addressDetail,
                    'ktp_postal_code' => '55242',
                    'domicile_same_as_ktp' => true,
                    'domicile_province_code' => '34',
                    'domicile_province_name' => 'Daerah Istimewa Yogyakarta',
                    'domicile_regency_code' => $data['regency_code'],
                    'domicile_regency_name' => $data['city'],
                    'domicile_address_detail' => $addressDetail,
                    'domicile_postal_code' => '55242',
                    'latitude' => $data['lat'],
                    'longitude' => $data['lng'],
                    'physical_answers' => $physicalAnswers,
                    'current_step' => 7,
                    'submitted_at' => now()->subDays(15),
                    'reviewed_at' => $status === 'verified' ? now()->subDays(10) : ($status === 'rejected' ? now()->subDays(3) : null),
                    'rejection_reason' => $status === 'rejected'
                        ? 'Foto KTP tidak terbaku jelas. Unggah ulang foto yang tajam dan lengkap.'
                        : null,
                    'submission_count' => $status === 'rejected' ? 2 : 1,
                    'rejection_history' => $status === 'rejected' ? [
                        ['reason' => 'Berkas video bukti kurang dari batas minimal.', 'rejected_at' => now()->subDays(5)->toISOString()],
                    ] : null,
                ]
            );

            // Bersihkan media & sertifikat lama supaya seeder aman dijalankan ulang
            PartnerMedia::where('user_id', $user->id)->delete();
            PartnerCertificate::where('user_id', $user->id)->delete();

            // Jumlah foto, video, dan sertifikasi mengikuti syarat minimum kategori layanan.
            $category = $serviceType?->category;
            $photoCount = max(3, (int) ($category?->min_photos ?? 3));
            $videoCount = max(1, (int) ($category?->min_videos ?? 1));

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

            // Sertifikasi sesuai syarat minimum kategori (umum: 0, menengah: 1, tinggi: 2)
            $certCount = (int) ($category?->min_certificates ?? 0);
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
