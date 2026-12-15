<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Category;
use App\Models\PartnerProfile;
use App\Models\Service;
use App\Models\ServiceType;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PartnerServiceCrudTest extends TestCase
{
    use RefreshDatabase;

    private User $partner;

    private ServiceType $lowType;

    private ServiceType $highType;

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

        PartnerProfile::create([
            'user_id' => $this->partner->id,
            'verification_status' => 'verified',
            'service_category_risk' => 'low',
            'verified_at' => now(),
        ]);

        $low = Category::create(['name' => 'Umum', 'slug' => 'umum', 'risk_level' => 'low']);
        $high = Category::create(['name' => 'Tinggi', 'slug' => 'tinggi', 'risk_level' => 'high']);
        $this->lowType = ServiceType::create(['category_id' => $low->id, 'name' => 'Kuli bangunan', 'slug' => 'kuli-bangunan']);
        $this->highType = ServiceType::create(['category_id' => $high->id, 'name' => 'Kesehatan', 'slug' => 'kesehatan']);
    }

    private function payload(array $override = []): array
    {
        return array_merge([
            'title' => 'Servis atap rumah',
            'description' => 'Perbaikan atap bocor dan ganti genteng.',
            'service_type_id' => $this->lowType->id,
            'price_amount' => 50000,
            'price_unit' => 'hour',
            'min_duration' => 2,
        ], $override);
    }

    public function test_types_endpoint_only_lists_types_within_partner_risk(): void
    {
        Sanctum::actingAs($this->partner);

        $response = $this->getJson('/api/partner/my-services/types')->assertOk();

        $ids = collect($response->json('data'))->pluck('id')->all();
        $this->assertContains($this->lowType->id, $ids);
        $this->assertNotContains($this->highType->id, $ids);
    }

    public function test_partner_can_create_service_which_starts_unpublished(): void
    {
        Sanctum::actingAs($this->partner);

        $this->postJson('/api/partner/my-services', $this->payload())
            ->assertCreated()
            ->assertJsonPath('service.is_published', false)
            ->assertJsonPath('service.service_type.id', $this->lowType->id);

        $this->assertDatabaseCount('services', 1);
    }

    public function test_create_rejects_type_above_partner_risk(): void
    {
        Sanctum::actingAs($this->partner);

        $this->postJson('/api/partner/my-services', $this->payload(['service_type_id' => $this->highType->id]))
            ->assertStatus(422);
    }

    public function test_create_requires_service_type(): void
    {
        Sanctum::actingAs($this->partner);

        $data = $this->payload();
        unset($data['service_type_id']);

        $this->postJson('/api/partner/my-services', $data)
            ->assertStatus(422)
            ->assertJsonValidationErrors(['service_type_id']);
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
