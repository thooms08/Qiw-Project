<?php

namespace Database\Seeders;

use App\Enums\Role;
use App\Models\AdditionalProof;
use App\Models\PartnerProfile;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * Backfill username, display_name, dan partner_profiles untuk semua pengguna.
 * Tambahkan beberapa akun dummy untuk menguji fitur profil.
 * Seeder aman dijalankan berulang (idempoten).
 */
class ProfileSeeder extends Seeder
{
    public function run(): void
    {
        // ----------------------------------------------------------------
        // 1. Backfill username & display_name untuk semua user lama
        // ----------------------------------------------------------------
        User::whereNull('username')->chunk(100, function ($users) {
            foreach ($users as $user) {
                $base = Str::slug(preg_replace('/[^a-zA-Z0-9 ]/', '', $user->name ?? 'user'), '_');
                $base = strtolower(substr($base ?: 'user', 0, 20));
                $candidate = $base;
                $i = 1;
                while (User::where('username', $candidate)->where('id', '!=', $user->id)->exists()) {
                    $candidate = $base.'_'.$i++;
                }
                $user->update([
                    'username' => $candidate,
                    'display_name' => $user->display_name ?? $user->name,
                ]);
            }
        });

        // ----------------------------------------------------------------
        // 2. Customer dummy yang sudah ada: tambahkan kontak dan foto profil
        // ----------------------------------------------------------------
        $customer = User::where('email', 'customer@qiw.test')->first();
        if ($customer) {
            $customer->update([
                'phone_whatsapp' => '6281234567890',
                'username' => $customer->username ?? 'budi_santoso',
                'display_name' => 'Budi Santoso',
                // Lokasi lengkap — wajib ada sejak Tahap B agar bisa memesan
                'location_province_code' => '34',
                'location_province_name' => 'Daerah Istimewa Yogyakarta',
                'location_regency_code' => '34.71',
                'location_regency_name' => 'Kota Yogyakarta',
                'location_district_code' => '34.71.01',
                'location_district_name' => 'Danurejan',
                'location_address_detail' => 'Jl. Mangkubumi No. 10, RT 02 RW 05',
                'location_landmark' => 'Dekat Tugu Yogyakarta',
                'location_latitude' => -7.7956,
                'location_longitude' => 110.3695,
            ]);
        }

        // ----------------------------------------------------------------
        // 3. Mitra dummy yang sudah ada: pastikan partner_profile ada
        // ----------------------------------------------------------------
        $partner = User::where('email', 'partner@qiw.test')->first();
        if ($partner) {
            $partner->update([
                'phone_whatsapp' => '6287654321098',
                'username' => $partner->username ?? 'warung_pak_eko',
                'display_name' => 'Warung Pak Eko',
            ]);
            PartnerProfile::firstOrCreate(
                ['user_id' => $partner->id],
                [
                    'verification_status' => 'verified',
                    'city' => 'Yogyakarta',
                    'domicile_province_code' => '34',
                    'domicile_province_name' => 'Daerah Istimewa Yogyakarta',
                    'domicile_regency_code' => '34.71',
                    'domicile_regency_name' => 'Kota Yogyakarta',
                    'domicile_address_detail' => 'Jl. Malioboro No. 1',
                    'latitude' => -7.7956,
                    'longitude' => 110.3695,
                    'experience_years' => 5,
                    'completed_jobs' => 42,
                ]
            );
        }

        // ----------------------------------------------------------------
        // 4. Tambahan akun dummy untuk menguji berbagai kondisi profil
        // ----------------------------------------------------------------
        $dummies = [
            [
                'name' => 'Siti Nurhaliza',
                'email' => 'siti@qiw.test',
                'username' => 'siti_nurhaliza',
                'display_name' => 'Siti Nurhaliza',
                'phone_whatsapp' => '6281111111111',
                'role' => Role::Customer,
                'profile' => null,
                // Sengaja tanpa lokasi — contoh Customer yang akan diblokir saat memesan
            ],
            [
                'name' => 'Ahmad Teknisi',
                'email' => 'ahmad@qiw.test',
                'username' => 'ahmad_teknisi',
                'display_name' => 'Ahmad Teknisi',
                'phone_whatsapp' => '6282222222222',
                'role' => Role::Partner,
                'profile' => [
                    'verification_status' => 'verified',
                    'service_type' => 'Servis Elektronik & Mesin',
                    'service_category' => 'Kategori Menengah',
                    'service_category_risk' => 'medium',
                    'domicile_province_code' => '34',
                    'domicile_province_name' => 'Daerah Istimewa Yogyakarta',
                    'domicile_regency_code' => '34.02',
                    'domicile_regency_name' => 'Kabupaten Bantul',
                    'domicile_address_detail' => 'Jl. Parangtritis No. 55',
                    'latitude' => -7.8884,
                    'longitude' => 110.3283,
                    'experience_years' => 8,
                    'completed_jobs' => 93,
                ],
            ],
            [
                'name' => 'Dewi Mitra Pending',
                'email' => 'dewi_pending@qiw.test',
                'username' => 'dewi_mitra',
                'display_name' => 'Dewi Rahayu',
                'phone_whatsapp' => '6283333333333',
                'role' => Role::Partner,
                'profile' => [
                    'verification_status' => 'pending',
                    'service_type' => 'Makeup & Dekorasi',
                    'service_category' => 'Kategori Menengah',
                    'service_category_risk' => 'medium',
                ],
            ],
        ];

        foreach ($dummies as $data) {
            $user = User::updateOrCreate(
                ['email' => $data['email']],
                [
                    'name' => $data['name'],
                    'password' => Hash::make('password'),
                    'role' => $data['role'],
                    'username' => $data['username'],
                    'display_name' => $data['display_name'],
                    'phone_whatsapp' => $data['phone_whatsapp'],
                ]
            );

            if ($data['profile']) {
                PartnerProfile::updateOrCreate(
                    ['user_id' => $user->id],
                    $data['profile']
                );
            }
        }

        // ----------------------------------------------------------------
        // 5. Tambah bukti dummy dengan status berbeda untuk Ahmad (approved)
        // ----------------------------------------------------------------
        $ahmad = User::where('email', 'ahmad@qiw.test')->first();
        if ($ahmad) {
            // Hapus dulu bukti lama agar idempoten
            AdditionalProof::where('user_id', $ahmad->id)->delete();

            $proofData = [
                [
                    'kind' => 'certificate',
                    'title' => 'Sertifikat Teknisi AC (Sudah Disetujui)',
                    'review_status' => 'approved',
                    'mime' => 'image/webp',
                    'size' => 180_000,
                ],
                [
                    'kind' => 'proof_photo',
                    'title' => 'Foto Perbaikan Kulkas Pelanggan',
                    'review_status' => 'pending',
                    'mime' => 'image/webp',
                    'size' => 240_000,
                ],
                [
                    'kind' => 'certificate',
                    'title' => 'Sertifikat yang Ditolak (tidak relevan)',
                    'review_status' => 'rejected',
                    'rejection_reason' => 'Sertifikat tidak sesuai bidang pekerjaan yang didaftarkan.',
                    'mime' => 'application/pdf',
                    'size' => 350_000,
                ],
            ];

            // Buat file WebP placeholder untuk contoh
            $placeholderPath = 'profile-proofs/ahmad-placeholder-'.Str::random(8).'.webp';
            $this->createPlaceholderWebp(storage_path('app/private/'.$placeholderPath));

            foreach ($proofData as $proof) {
                AdditionalProof::create(array_merge($proof, [
                    'user_id' => $ahmad->id,
                    'path' => $proof['mime'] === 'application/pdf'
                        ? 'profile-proofs/placeholder.pdf'
                        : $placeholderPath,
                ]));
            }
        }

        $this->command?->info('ProfileSeeder: selesai.');
    }

    private function createPlaceholderWebp(string $fullPath): void
    {
        $dir = dirname($fullPath);
        if (! is_dir($dir)) {
            mkdir($dir, 0755, true);
        }
        if (function_exists('imagecreatetruecolor')) {
            $img = imagecreatetruecolor(200, 150);
            imagefill($img, 0, 0, imagecolorallocate($img, 239, 245, 255));
            imagefilledrectangle($img, 20, 30, 180, 120, imagecolorallocate($img, 31, 95, 214));
            imagewebp($img, $fullPath, 82);
            imagedestroy($img);
        }
    }
}
