<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Category;
use App\Models\PartnerProfile;
use App\Models\PartnerRegistration;
use App\Models\RegistrationFile;
use App\Models\ServiceType;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PartnerExperienceTest extends TestCase
{
    use RefreshDatabase;

    public function test_registration_step_five_requires_and_saves_experience_years(): void
    {
        $partner = User::create([
            'name' => 'Mitra Pengalaman',
            'email' => 'partner-experience@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Partner,
        ]);
        Sanctum::actingAs($partner);

        $this->postJson('/api/partner/registration/step5', [
            'physical_answers' => [
                'experience_years' => '9',
                'skills' => ['Perbaikan umum'],
            ],
        ])->assertOk()
            ->assertJsonPath('registration.physical_answers.experience_years', 9)
            ->assertJsonPath('registration.physical_answers.skills.0', 'Perbaikan umum');

        $this->assertSame(
            9,
            PartnerRegistration::where('user_id', $partner->id)->firstOrFail()->physical_answers['experience_years']
        );

        $this->postJson('/api/partner/registration/step5', [
            'physical_answers' => ['experience_years' => ''],
        ])->assertUnprocessable();
    }

    public function test_admin_approval_copies_registration_experience_to_partner_profile(): void
    {
        $partner = User::create([
            'name' => 'Mitra Pengalaman',
            'email' => 'partner-approval-experience@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Partner,
        ]);
        $admin = User::create([
            'name' => 'Admin Pengalaman',
            'email' => 'admin-experience@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Admin,
        ]);
        $category = Category::create([
            'name' => 'Kategori Pengalaman',
            'slug' => 'kategori-pengalaman',
            'risk_level' => 'low',
        ]);
        $serviceType = ServiceType::create([
            'category_id' => $category->id,
            'name' => 'Layanan Pengalaman',
            'slug' => 'layanan-pengalaman',
        ]);
        $nik = '1234567890123456';
        $registration = PartnerRegistration::create([
            'user_id' => $partner->id,
            'service_type_id' => $serviceType->id,
            'status' => 'pending',
            'nik_encrypted' => PartnerRegistration::encryptNik($nik),
            'nik_hash' => PartnerRegistration::nikHash($nik),
            'full_name' => 'Mitra Pengalaman',
            'ktp_province_code' => '34',
            'ktp_province_name' => 'DI Yogyakarta',
            'ktp_regency_code' => '34.71',
            'ktp_regency_name' => 'Kota Yogyakarta',
            'ktp_address_detail' => 'Jalan Uji',
            'physical_answers' => ['experience_years' => 9],
        ]);

        foreach (['ktp', 'selfie', 'proof_photo', 'proof_photo', 'proof_photo'] as $kind) {
            RegistrationFile::create([
                'registration_id' => $registration->id,
                'kind' => $kind,
                'path' => "test/{$kind}-{$registration->id}",
                'mime' => 'image/webp',
                'size' => 1,
            ]);
        }

        Sanctum::actingAs($admin);

        $this->postJson("/api/admin/registrations/{$registration->id}/approve")
            ->assertOk()
            ->assertJsonPath('status', 'approved');

        $this->assertSame(
            9,
            PartnerProfile::where('user_id', $partner->id)->firstOrFail()->experience_years
        );
    }

    public function test_registration_requires_photo_evidence_without_video_and_rejects_video_uploads(): void
    {
        $partner = User::create([
            'name' => 'Mitra Bukti Foto',
            'email' => 'partner-photo-proof@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Partner,
        ]);
        $category = Category::create([
            'name' => 'Kategori Menengah',
            'slug' => 'kategori-menengah-foto',
            'risk_level' => 'medium',
            'min_photos' => 4,
            'min_videos' => 0,
            'min_certificates' => 1,
        ]);
        $serviceType = ServiceType::create([
            'category_id' => $category->id,
            'name' => 'Layanan Menengah',
            'slug' => 'layanan-menengah-foto',
        ]);
        $nik = '1234567890123456';
        $registration = PartnerRegistration::create([
            'user_id' => $partner->id,
            'service_type_id' => $serviceType->id,
            'status' => 'draft',
            'nik_encrypted' => PartnerRegistration::encryptNik($nik),
            'nik_hash' => PartnerRegistration::nikHash($nik),
            'full_name' => 'Mitra Bukti Foto',
        ]);

        foreach (['ktp', 'selfie', 'proof_photo', 'proof_photo', 'proof_photo', 'proof_photo', 'certificate'] as $index => $kind) {
            RegistrationFile::create([
                'registration_id' => $registration->id,
                'kind' => $kind,
                'path' => "test/{$kind}-{$registration->id}-{$index}",
                'mime' => 'image/webp',
                'size' => 1,
            ]);
        }

        Sanctum::actingAs($partner);

        $this->getJson('/api/partner/service-types')
            ->assertOk()
            ->assertJsonMissingPath('categories.0.min_videos');

        $this->getJson('/api/partner/registration')
            ->assertOk()
            ->assertJsonPath('registration.requirements.proof_photo', 4)
            ->assertJsonPath('registration.requirements.certificate', 1)
            ->assertJsonMissingPath('registration.requirements.proof_video');

        $this->post('/api/partner/registration/files', [
            'kind' => 'proof_video',
            'file' => UploadedFile::fake()->create('bukti.mp4', 10, 'video/mp4'),
        ], ['Accept' => 'application/json'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['kind']);

        $this->postJson('/api/partner/registration/submit', ['consent' => '1'])
            ->assertOk()
            ->assertJsonPath('registration.status', 'pending');
    }
}
