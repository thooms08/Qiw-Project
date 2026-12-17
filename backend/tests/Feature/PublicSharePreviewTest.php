<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Category;
use App\Models\PartnerProfile;
use App\Models\Service;
use App\Models\ServiceType;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PublicSharePreviewTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_service_url_contains_service_social_metadata(): void
    {
        config(['xendit.frontend_url' => 'https://qiw.biz.id']);

        $partner = User::create([
            'name' => 'Mitra Uji',
            'email' => 'partner-share-preview@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Partner,
        ]);
        PartnerProfile::create([
            'user_id' => $partner->id,
            'verification_status' => 'verified',
        ]);
        $category = Category::create([
            'name' => 'Kategori Uji',
            'slug' => 'kategori-share-uji',
            'risk_level' => 'low',
        ]);
        $serviceType = ServiceType::create([
            'category_id' => $category->id,
            'name' => 'Jenis Uji',
            'slug' => 'jenis-share-uji',
        ]);
        Service::create([
            'user_id' => $partner->id,
            'service_type_id' => $serviceType->id,
            'title' => 'Layanan Uji',
            'slug' => 'layanan-share-uji',
            'description' => '<p>Deskripsi <strong>singkat</strong> &amp; jelas.</p>',
            'area' => 'Yogyakarta',
            'price_amount' => 100000,
            'price_unit' => 'hour',
            'photos' => ['https://cdn.qiw.test/foto.jpg'],
        ]);

        $this->get('/layanan/layanan-share-uji')
            ->assertOk()
            ->assertSee('<meta property="og:title" content="Layanan Uji | QIW" />', false)
            ->assertSee('Deskripsi singkat &amp; jelas.')
            ->assertSee('https://qiw.biz.id/layanan/layanan-share-uji')
            ->assertSee('https://cdn.qiw.test/foto.jpg');
    }

    public function test_unavailable_service_share_url_returns_not_found(): void
    {
        $this->get('/layanan/tidak-tersedia')->assertNotFound();
    }
}
