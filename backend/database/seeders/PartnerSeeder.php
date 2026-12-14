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
        // Kategori umum
        ['name' => 'Slamet Riyadi', 'email' => 'slamet@qiw.test', 'phone' => '6281227000101', 'gender' => 'L', 'birth_date' => '1988-05-12', 'type' => 'kuli-bangunan', 'img' => 12, 'city' => 'Kota Yogyakarta', 'regency_code' => '34.71', 'lat' => -7.7956, 'lng' => 110.3695, 'exp' => 8, 'jobs' => 126, 'status' => 'verified'],
        ['name' => 'Bambang Kurniawan', 'email' => 'bambang@qiw.test', 'phone' => '6281227000102', 'gender' => 'L', 'birth_date' => '1991-08-20', 'type' => 'kuli-angkut', 'img' => 33, 'city' => 'Kabupaten Sleman', 'regency_code' => '34.04', 'lat' => -7.7295, 'lng' => 110.3865, 'exp' => 5, 'jobs' => 84, 'status' => 'verified'],
        ['name' => 'Joko Susilo', 'email' => 'joko@qiw.test', 'phone' => '6281227000103', 'gender' => 'L', 'birth_date' => '1994-03-14', 'type' => 'kuli-serabutan', 'img' => 51, 'city' => 'Kabupaten Bantul', 'regency_code' => '34.02', 'lat' => -7.8884, 'lng' => 110.3283, 'exp' => 3, 'jobs' => 41, 'status' => 'verified'],
        ['name' => 'Parto Wijaya', 'email' => 'parto@qiw.test', 'phone' => '6281227000104', 'gender' => 'L', 'birth_date' => '1985-11-02', 'type' => 'kuli-bangunan', 'img' => 60, 'city' => 'Kabupaten Sleman', 'regency_code' => '34.04', 'lat' => -7.7596, 'lng' => 110.4177, 'exp' => 10, 'jobs' => 158, 'status' => 'verified'],

        // Kategori menengah: mayoritas disetujui admin, satu menunggu
        ['name' => 'Dewi Lestari', 'email' => 'dewi@qiw.test', 'phone' => '6281227000105', 'gender' => 'P', 'birth_date' => '1992-07-19', 'type' => 'perawatan-pelayanan', 'img' => 44, 'city' => 'Kota Yogyakarta', 'regency_code' => '34.71', 'lat' => -7.7812, 'lng' => 110.3634, 'exp' => 6, 'jobs' => 203, 'status' => 'verified'],
        ['name' => 'Agus Prasetyo', 'email' => 'agus@qiw.test', 'phone' => '6281227000106', 'gender' => 'L', 'birth_date' => '1984-01-25', 'type' => 'servis-elektronik-mesin', 'img' => 15, 'city' => 'Kota Yogyakarta', 'regency_code' => '34.71', 'lat' => -7.8104, 'lng' => 110.3542, 'exp' => 12, 'jobs' => 310, 'status' => 'verified'],
        ['name' => 'Hendra Gunawan', 'email' => 'hendra@qiw.test', 'phone' => '6281227000107', 'gender' => 'L', 'birth_date' => '1989-09-09', 'type' => 'supir-kendaraan', 'img' => 68, 'city' => 'Kabupaten Sleman', 'regency_code' => '34.04', 'lat' => -7.7123, 'lng' => 110.4210, 'exp' => 9, 'jobs' => 174, 'status' => 'verified'],
        ['name' => 'Siti Rahmawati', 'email' => 'siti@qiw.test', 'phone' => '6281227000108', 'gender' => 'P', 'birth_date' => '1995-04-30', 'type' => 'perawatan-pelayanan', 'img' => 47, 'city' => 'Kota Yogyakarta', 'regency_code' => '34.71', 'lat' => -7.7982, 'lng' => 110.3762, 'exp' => 4, 'jobs' => 57, 'status' => 'pending'],

        // Kategori tinggi: mayoritas disetujui admin, satu menunggu
        ['name' => 'Maya Anggraini', 'email' => 'maya@qiw.test', 'phone' => '6281227000109', 'gender' => 'P', 'birth_date' => '1990-12-03', 'type' => 'kesehatan-pelayanan', 'img' => 32, 'city' => 'Kabupaten Sleman', 'regency_code' => '34.04', 'lat' => -7.7712, 'lng' => 110.3990, 'exp' => 7, 'jobs' => 92, 'status' => 'verified'],
        ['name' => 'Rizky Pratama', 'email' => 'rizky@qiw.test', 'phone' => '6281227000110', 'gender' => 'L', 'birth_date' => '1993-06-17', 'type' => 'teknologi-pemrograman', 'img' => 11, 'city' => 'Kabupaten Sleman', 'regency_code' => '34.04', 'lat' => -7.7463, 'lng' => 110.4265, 'exp' => 5, 'jobs' => 118, 'status' => 'verified'],
        ['name' => 'Budi Hartono', 'email' => 'hartono@qiw.test', 'phone' => '6281227000111', 'gender' => 'L', 'birth_date' => '1986-02-28', 'type' => 'manajemen-akuntansi', 'img' => 59, 'city' => 'Kabupaten Bantul', 'regency_code' => '34.02', 'lat' => -7.8250, 'lng' => 110.3400, 'exp' => 11, 'jobs' => 137, 'status' => 'verified'],
        ['name' => 'Andi Saputra', 'email' => 'andi@qiw.test', 'phone' => '6281227000112', 'gender' => 'L', 'birth_date' => '1997-10-11', 'type' => 'teknologi-pemrograman', 'img' => 14, 'city' => 'Kota Yogyakarta', 'regency_code' => '34.71', 'lat' => -7.7648, 'lng' => 110.4065, 'exp' => 2, 'jobs' => 19, 'status' => 'pending'],

        // Dummy ditolak: untuk menguji alur 'Perbaiki dan Ajukan Kembali'
        ['name' => 'Eko Prabowo', 'email' => 'eko@qiw.test', 'phone' => '6281227000113', 'gender' => 'L', 'birth_date' => '1990-03-08', 'type' => 'kuli-bangunan', 'img' => 13, 'city' => 'Kabupaten Bantul', 'regency_code' => '34.02', 'lat' => -7.8390, 'lng' => 110.3310, 'exp' => 6, 'jobs' => 12, 'status' => 'rejected'],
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

            // Foto bukti minimal 3 untuk semua tingkat (dari kategori).
            $photoCount = 3;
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
