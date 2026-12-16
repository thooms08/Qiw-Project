<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Category;
use App\Models\PartnerProfile;
use App\Models\PartnerRegistration;
use App\Models\Service;
use App\Models\ServiceType;
use App\Models\User;
use App\Support\MediaStorage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PartnerServiceCrudTest extends TestCase
{
    use RefreshDatabase;

    private User $partner;

    private ServiceType $lowType;

    private ServiceType $highType;

    /** @var list<string> */
    private array $createdPublicPaths = [];

    protected function setUp(): void
    {
        parent::setUp();

        $this->partner = User::create([
            'name' => 'Mitra Uji',
            'email' => 'mitra-crud@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Partner,
            'email_verified_at' => now(),
        ]);

        $low = Category::create(['name' => 'Umum', 'slug' => 'umum', 'risk_level' => 'low']);
        $high = Category::create(['name' => 'Tinggi', 'slug' => 'tinggi', 'risk_level' => 'high']);
        $this->lowType = ServiceType::create(['category_id' => $low->id, 'name' => 'Kuli bangunan', 'slug' => 'kuli-bangunan']);
        $this->highType = ServiceType::create(['category_id' => $high->id, 'name' => 'Kesehatan', 'slug' => 'kesehatan']);

        PartnerProfile::create([
            'user_id' => $this->partner->id,
            'service_type' => $this->lowType->name,
            'verification_status' => 'verified',
            'service_category_risk' => 'low',
            'verified_at' => now(),
        ]);

        PartnerRegistration::create([
            'user_id' => $this->partner->id,
            'service_type_id' => $this->lowType->id,
            'status' => 'approved',
            'nik_encrypted' => PartnerRegistration::encryptNik('3471011205880099'),
            'nik_hash' => PartnerRegistration::nikHash('3471011205880099'),
            'full_name' => 'Mitra Uji',
        ]);
    }

    protected function tearDown(): void
    {
        foreach ($this->createdPublicPaths as $url) {
            MediaStorage::deletePublic($url);
        }
        parent::tearDown();
    }

    private function payload(array $override = []): array
    {
        return array_merge([
            'title' => 'Servis atap rumah',
            'description' => 'Perbaikan atap bocor dan ganti genteng.',
            'price_amount' => 50000,
            'price_unit' => 'hour',
            'min_duration' => 2,
        ], $override);
    }

    private function fakePng(string $name = 'foto.png'): UploadedFile
    {
        $tmp = tempnam(sys_get_temp_dir(), 'qiw_test_');
        $img = imagecreatetruecolor(40, 40);
        $red = imagecolorallocate($img, 229, 50, 45);
        imagefill($img, 0, 0, $red);
        imagepng($img, $tmp);
        imagedestroy($img);

        return new UploadedFile($tmp, $name, 'image/png', null, true);
    }

    public function test_index_returns_registered_service_type_readonly(): void
    {
        Sanctum::actingAs($this->partner);

        $this->getJson('/api/partner/my-services')
            ->assertOk()
            ->assertJsonPath('registered_service_type.id', $this->lowType->id)
            ->assertJsonPath('registered_service_type.name', $this->lowType->name);
    }

    public function test_partner_can_create_service_auto_published_and_ignores_frontend_type(): void
    {
        Sanctum::actingAs($this->partner);

        // Frontend mencoba memaksa service_type_id ke kategori tinggi — backend harus mengabaikan (Butir 4 & 6)
        $res = $this->postJson('/api/partner/my-services', $this->payload([
            'service_type_id' => $this->highType->id,
        ]));

        $res->assertCreated()
            ->assertJsonPath('service.is_published', true)
            ->assertJsonPath('service.service_type.id', $this->lowType->id);

        $this->assertDatabaseCount('services', 1);
    }

    public function test_partner_can_create_service_with_multiple_photos_saved_in_public_uploads(): void
    {
        Sanctum::actingAs($this->partner);

        $res = $this->post('/api/partner/my-services', array_merge($this->payload(), [
            'photos' => [
                $this->fakePng('foto1.png'),
                $this->fakePng('foto2.png'),
            ],
        ]), ['Accept' => 'application/json']);

        $res->assertCreated();
        $photos = $res->json('service.photos');
        $this->assertCount(2, $photos);

        foreach ($photos as $url) {
            $this->createdPublicPaths[] = $url;
            $this->assertStringStartsWith('/uploads/services/', $url);
            $this->assertStringEndsWith('.webp', $url);
            $this->assertNotNull(MediaStorage::resolvePublicFilePath($url));
        }

        // Hapus satu foto dan pastikan file fisik juga terhapus
        $serviceId = $res->json('service.id');
        $removedUrl = $photos[0];
        $this->deleteJson("/api/partner/my-services/{$serviceId}/photos", ['index' => 0])
            ->assertOk()
            ->assertJsonCount(1, 'photos');

        $this->assertNull(MediaStorage::resolvePublicFilePath($removedUrl));
    }

    public function test_partner_can_update_and_delete_own_service(): void
    {
        Sanctum::actingAs($this->partner);

        $id = $this->postJson('/api/partner/my-services', $this->payload())->json('service.id');

        $this->patchJson("/api/partner/my-services/{$id}", ['price_amount' => 75000])
            ->assertOk()
            ->assertJsonPath('service.price_amount', 75000);

        $this->deleteJson("/api/partner/my-services/{$id}")->assertOk();
        $this->assertDatabaseMissing('services', ['id' => $id]);
    }

    public function test_partner_cannot_touch_another_partners_service(): void
    {
        $other = User::create([
            'name' => 'Mitra Lain',
            'email' => 'mitra-lain@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Partner,
            'email_verified_at' => now(),
        ]);

        $service = Service::create([
            'user_id' => $other->id,
            'service_type_id' => $this->lowType->id,
            'title' => 'Milik orang lain',
            'slug' => 'milik-orang-lain',
            'description' => 'x',
            'price_amount' => 10000,
            'price_unit' => 'hour',
            'min_duration' => 1,
            'is_published' => true,
        ]);

        Sanctum::actingAs($this->partner);

        $this->patchJson("/api/partner/my-services/{$service->id}", ['title' => 'Diubah'])->assertNotFound();
        $this->deleteJson("/api/partner/my-services/{$service->id}")->assertNotFound();
    }
}
