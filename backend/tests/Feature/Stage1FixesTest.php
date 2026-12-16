<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Category;
use App\Models\Order;
use App\Models\PartnerProfile;
use App\Models\RegistrationFile;
use App\Models\Service;
use App\Models\ServiceType;
use App\Models\User;
use App\Models\UserNotification;
use App\Support\MediaStorage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class Stage1FixesTest extends TestCase
{
    use RefreshDatabase;

    /** @var list<string> */
    private array $publicCleanup = [];

    protected function tearDown(): void
    {
        foreach ($this->publicCleanup as $url) {
            MediaStorage::deletePublic($url);
        }
        parent::tearDown();
    }

    private function fakePng(string $name = 'img.png'): UploadedFile
    {
        $tmp = tempnam(sys_get_temp_dir(), 'qiw_s1_');
        $img = imagecreatetruecolor(32, 32);
        $blue = imagecolorallocate($img, 31, 95, 214);
        imagefill($img, 0, 0, $blue);
        imagepng($img, $tmp);
        imagedestroy($img);

        return new UploadedFile($tmp, $name, 'image/png', null, true);
    }

    public function test_butir3_and_5_registration_files_storage_locations_and_review_summary(): void
    {
        Storage::fake('local');

        $partner = User::create([
            'name' => 'Calon Mitra',
            'email' => 'calon@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Partner,
            'email_verified_at' => now(),
        ]);

        $cat = Category::create(['name' => 'Umum', 'slug' => 'umum', 'risk_level' => 'low']);
        $type = ServiceType::create(['category_id' => $cat->id, 'name' => 'Kuli bangunan', 'slug' => 'kuli-bangunan']);

        Sanctum::actingAs($partner);

        $this->postJson('/api/partner/registration/step1', ['service_type_id' => $type->id])->assertOk();

        // Unggah KTP (privat) & proof_photo (publik)
        $ktpRes = $this->post('/api/partner/registration/files', [
            'kind' => 'ktp',
            'file' => $this->fakePng('ktp.png'),
        ], ['Accept' => 'application/json'])->assertCreated();

        $proofRes = $this->post('/api/partner/registration/files', [
            'kind' => 'proof_photo',
            'file' => $this->fakePng('bukti.png'),
        ], ['Accept' => 'application/json'])->assertCreated();

        $ktpFile = RegistrationFile::find($ktpRes->json('file.id'));
        $proofFile = RegistrationFile::find($proofRes->json('file.id'));

        // KTP disimpan di storage privat assets/ktp/...
        $this->assertStringStartsWith('assets/ktp/', $ktpFile->path);
        Storage::disk('local')->assertExists($ktpFile->path);

        // proof_photo disimpan di public/uploads/partner-proofs/... tanpa symlink
        $this->publicCleanup[] = $proofFile->path;
        $this->assertStringStartsWith('/uploads/partner-proofs/', $proofFile->path);
        $this->assertNotNull(MediaStorage::resolvePublicFilePath($proofFile->path));
        $this->assertSame($proofFile->path, $proofRes->json('file.url'));

        // Akses KTP tanpa signature valid ditolak 403
        $this->get("/api/partner/registration/files/{$ktpFile->id}")->assertStatus(403);

        // Ambil draft registrasi: files & file_counts konsisten untuk Step 7
        $draft = $this->getJson('/api/partner/registration')->assertOk();
        $draft->assertJsonCount(2, 'registration.files')
            ->assertJsonPath('registration.file_counts.ktp', 1)
            ->assertJsonPath('registration.file_counts.proof_photo', 1);
    }

    public function test_butir5_profile_photo_saved_privately_under_assets_profiles(): void
    {
        Storage::fake('local');

        $customer = User::create([
            'name' => 'Customer Foto',
            'email' => 'foto@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Customer,
            'email_verified_at' => now(),
        ]);

        Sanctum::actingAs($customer);

        $this->post('/api/profile/photo', ['photo' => $this->fakePng('avatar.png')], ['Accept' => 'application/json'])
            ->assertOk();

        $fresh = $customer->fresh();
        $this->assertStringStartsWith('assets/profiles/', $fresh->photo_path);
        Storage::disk('local')->assertExists($fresh->photo_path);

        // Tidak dapat diakses tanpa tanda tangan valid
        $this->get("/api/profile/photos/{$customer->id}")->assertStatus(403);
    }

    public function test_butir11_notifications_include_order_summary_and_mark_read(): void
    {
        $customer = User::create([
            'name' => 'Pelanggan Notif',
            'email' => 'notif@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Customer,
            'email_verified_at' => now(),
        ]);
        $partner = User::create([
            'name' => 'Mitra Notif',
            'email' => 'mitra-notif@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Partner,
            'email_verified_at' => now(),
        ]);
        PartnerProfile::create(['user_id' => $partner->id, 'verification_status' => 'verified']);
        $cat = Category::create(['name' => 'Umum', 'slug' => 'umum-n', 'risk_level' => 'low']);
        $type = ServiceType::create(['category_id' => $cat->id, 'name' => 'Tukang', 'slug' => 'tukang-n']);
        $svc = Service::create([
            'user_id' => $partner->id,
            'service_type_id' => $type->id,
            'title' => 'Servis Pintu',
            'slug' => 'servis-pintu',
            'description' => 'Perbaikan pintu',
            'price_amount' => 80000,
            'price_unit' => 'hour',
            'min_duration' => 1,
            'is_published' => true,
        ]);
        $order = Order::create([
            'customer_id' => $customer->id,
            'partner_id' => $partner->id,
            'service_id' => $svc->id,
            'service_title' => 'Servis Pintu',
            'price_amount' => 80000,
            'price_unit' => 'hour',
            'duration' => 1,
            'subtotal' => 80000,
            'total' => 80000,
            'dp_amount' => 0,
            'remaining_amount' => 80000,
            'commission_rate' => 10,
            'commission_amount' => 8000,
            'partner_net_amount' => 72000,
            'payment_method' => 'cash',
            'status' => 'waiting_confirmation',
        ]);

        $notif = UserNotification::create([
            'user_id' => $customer->id,
            'type' => 'order_status',
            'title' => 'Pesanan dibuat',
            'message' => 'Menunggu konfirmasi Mitra.',
            'data' => ['order_code' => $order->code],
        ]);

        Sanctum::actingAs($customer);

        $this->getJson('/api/notifications')
            ->assertOk()
            ->assertJsonPath('unread_count', 1)
            ->assertJsonPath('notifications.0.order_summary.code', $order->code)
            ->assertJsonPath('notifications.0.order_summary.service_title', 'Servis Pintu');

        $this->postJson("/api/notifications/{$notif->id}/read")->assertOk();

        $this->getJson('/api/notifications')
            ->assertOk()
            ->assertJsonPath('unread_count', 0);
    }
}
