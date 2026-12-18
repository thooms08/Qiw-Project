<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\PartnerRegistration;
use App\Models\RegistrationFile;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminRegistrationProofFilesTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_view_work_proofs_from_approved_registrations(): void
    {
        Storage::fake('local');
        Storage::disk('local')->put('assets/partner-proofs/work.webp', 'approved-proof');

        $admin = User::create([
            'name' => 'Admin Proof Files',
            'email' => 'admin-proof-files@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Admin,
        ]);
        $partner = User::create([
            'name' => 'Approved Partner',
            'email' => 'approved-proof-files@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Partner,
        ]);
        $registration = PartnerRegistration::create([
            'user_id' => $partner->id,
            'status' => 'approved',
            'nik_encrypted' => PartnerRegistration::encryptNik('1234567890123456'),
            'nik_hash' => PartnerRegistration::nikHash('1234567890123456'),
            'full_name' => 'Approved Partner',
        ]);
        $proof = RegistrationFile::create([
            'registration_id' => $registration->id,
            'kind' => 'proof_photo',
            'path' => 'assets/partner-proofs/work.webp',
            'mime' => 'image/webp',
            'size' => 14,
        ]);
        RegistrationFile::create([
            'registration_id' => $registration->id,
            'kind' => 'ktp',
            'path' => 'assets/partner-proofs/identity.webp',
            'mime' => 'image/webp',
            'size' => 14,
        ]);

        $pendingPartner = User::create([
            'name' => 'Pending Partner',
            'email' => 'pending-proof-files@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Partner,
        ]);
        $pendingRegistration = PartnerRegistration::create([
            'user_id' => $pendingPartner->id,
            'status' => 'pending',
            'nik_encrypted' => PartnerRegistration::encryptNik('2234567890123456'),
            'nik_hash' => PartnerRegistration::nikHash('2234567890123456'),
            'full_name' => 'Pending Partner',
        ]);
        RegistrationFile::create([
            'registration_id' => $pendingRegistration->id,
            'kind' => 'proof_photo',
            'path' => 'assets/partner-proofs/pending.webp',
            'mime' => 'image/webp',
            'size' => 14,
        ]);

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/admin/registration-files')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.partner_name', 'Approved Partner')
            ->assertJsonPath('data.0.kind', 'proof_photo')
            ->assertJsonPath('data.0.review_status', 'approved');

        $this->get($response->json('data.0.file_url'))
            ->assertOk()
            ->assertHeader('content-type', 'image/webp');

        $this->assertSame($proof->id, $response->json('data.0.id'));
    }
}
