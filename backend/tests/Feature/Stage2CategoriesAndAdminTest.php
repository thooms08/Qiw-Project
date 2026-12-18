<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Category;
use App\Models\Order;
use App\Models\OrderProof;
use App\Models\PartnerProfile;
use App\Models\Service;
use App\Models\ServiceType;
use App\Models\User;
use App\Support\MediaStorage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class Stage2CategoriesAndAdminTest extends TestCase
{
    use RefreshDatabase;

    public function test_butir1_and_2_categories_rename_and_safe_disable_akuntansi(): void
    {
        $high = Category::create([
            'name' => 'Kategori Berisiko Tinggi',
            'slug' => 'berisiko-tinggi',
            'risk_level' => 'high',
            'requires_admin_verification' => true,
            'min_photos' => 5,
            'min_videos' => 2,
            'min_certificates' => 2,
            'sort_order' => 3,
        ]);

        $health = ServiceType::create([
            'category_id' => $high->id,
            'name' => 'Kesehatan & Pelayanan',
            'slug' => 'kesehatan-pelayanan',
            'is_active' => true,
        ]);
        $tech = ServiceType::create([
            'category_id' => $high->id,
            'name' => 'Teknologi dan Manufaktur',
            'slug' => 'teknologi-manufaktur',
            'is_active' => true,
        ]);
        $akuntansi = ServiceType::create([
            'category_id' => $high->id,
            'name' => 'Manajemen & Akuntansi',
            'slug' => 'manajemen-akuntansi',
            'is_active' => false,
        ]);

        $partner = User::create([
            'name' => 'Mitra Tinggi',
            'email' => 'mitra-t@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Partner,
            'email_verified_at' => now(),
        ]);
        PartnerProfile::create(['user_id' => $partner->id, 'verification_status' => 'verified']);

        $techSvc = Service::create([
            'user_id' => $partner->id,
            'service_type_id' => $tech->id,
            'title' => 'Servis CCTV & Perakitan',
            'slug' => 'servis-cctv-perakitan',
            'description' => 'Perakitan panel dan CCTV.',
            'price_amount' => 100000,
            'price_unit' => 'hour',
            'min_duration' => 1,
            'is_published' => true,
        ]);

        Service::create([
            'user_id' => $partner->id,
            'service_type_id' => $akuntansi->id,
            'title' => 'Layanan Akuntansi Lama',
            'slug' => 'layanan-akuntansi-lama',
            'description' => 'Data lama',
            'price_amount' => 100000,
            'price_unit' => 'hour',
            'min_duration' => 1,
            'is_published' => true, // meski published, jenis nonaktif tetap disembunyikan
        ]);

        // Pilihan register Mitra: tingkat tinggi hanya berisi 2 jenis (Kesehatan & Teknologi dan Manufaktur)
        $regTypes = $this->getJson('/api/partner/service-types')->assertOk();
        $highTypes = collect($regTypes->json('categories'))->firstWhere('slug', 'berisiko-tinggi')['types'];
        $this->assertCount(2, $highTypes);
        $this->assertEqualsCanonicalizing(
            ['kesehatan-pelayanan', 'teknologi-manufaktur'],
            collect($highTypes)->pluck('slug')->all(),
        );

        // Step 1 menolak jenis Manajemen & Akuntansi yang nonaktif
        Sanctum::actingAs($partner);
        $this->postJson('/api/partner/registration/step1', ['service_type_id' => $akuntansi->id])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['service_type_id']);

        // Katalog menyembunyikan Manajemen & Akuntansi dan mendukung alias slug lama teknologi-pemrograman
        $catalog = $this->getJson('/api/catalog?type=teknologi-pemrograman')->assertOk();
        $this->assertSame([$techSvc->slug], collect($catalog->json('data'))->pluck('slug')->all());

        $allCatalog = $this->getJson('/api/catalog')->assertOk();
        $this->assertNotContains('layanan-akuntansi-lama', collect($allCatalog->json('data'))->pluck('slug')->all());
    }

    public function test_butir14_admin_order_detail_and_private_proof_endpoint(): void
    {
        Storage::fake('local');

        $admin = User::create([
            'name' => 'Admin Uji',
            'email' => 'admin-s2@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Admin,
            'email_verified_at' => now(),
        ]);
        $customer = User::create([
            'name' => 'Customer Uji',
            'email' => 'cust-s2@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Customer,
            'email_verified_at' => now(),
        ]);
        $partner = User::create([
            'name' => 'Mitra Uji',
            'email' => 'part-s2@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Partner,
            'email_verified_at' => now(),
        ]);

        $cat = Category::create(['name' => 'Umum', 'slug' => 'umum-s2', 'risk_level' => 'low']);
        $type = ServiceType::create(['category_id' => $cat->id, 'name' => 'Tukang', 'slug' => 'tukang-s2', 'is_active' => true]);
        $svc = Service::create([
            'user_id' => $partner->id,
            'service_type_id' => $type->id,
            'title' => 'Perbaikan Pagar',
            'slug' => 'perbaikan-pagar',
            'description' => 'Las pagar',
            'price_amount' => 100000,
            'price_unit' => 'hour',
            'min_duration' => 1,
            'is_published' => true,
        ]);

        $order = Order::create([
            'customer_id' => $customer->id,
            'partner_id' => $partner->id,
            'service_id' => $svc->id,
            'service_title' => 'Perbaikan Pagar',
            'price_amount' => 100000,
            'price_unit' => 'hour',
            'duration' => 1,
            'subtotal' => 100000,
            'total' => 100000,
            'dp_amount' => 0,
            'remaining_amount' => 100000,
            'commission_rate' => 10,
            'commission_amount' => 10000,
            'partner_net_amount' => 90000,
            'payment_method' => 'cash',
            'status' => 'completed',
        ]);

        // Simpan foto bukti privat di storage/app/private/assets/order-proofs/...
        $tmp = tempnam(sys_get_temp_dir(), 'qiw_proof_');
        $img = imagecreatetruecolor(20, 20);
        imagepng($img, $tmp);
        imagedestroy($img);
        $path = MediaStorage::savePrivateWebp($tmp, 'image/png', "order-proofs/{$order->id}/customer");
        @unlink($tmp);

        $proof = OrderProof::create([
            'order_id' => $order->id,
            'uploaded_by' => $customer->id,
            'kind' => 'customer_work',
            'path' => $path,
            'mime' => 'image/webp',
            'size' => 1024,
        ]);

        // Tanpa login: 401
        $this->getJson("/api/admin/orders/{$order->id}/proofs/{$proof->id}")->assertUnauthorized();

        // Customer biasa: 403
        Sanctum::actingAs($customer);
        $this->getJson("/api/admin/orders/{$order->id}/proofs/{$proof->id}")->assertForbidden();

        // Admin: detail order memuat proofs & file dapat diakses
        Sanctum::actingAs($admin);
        $this->getJson('/api/admin/orders?status=completed')
            ->assertOk()
            ->assertJsonPath('data.0.commission_rate', 10)
            ->assertJsonPath('data.0.commission_amount', 10000);

        $this->getJson("/api/admin/orders/{$order->id}")
            ->assertOk()
            ->assertJsonCount(1, 'order.proofs')
            ->assertJsonPath('order.proofs.0.kind', 'customer_work')
            ->assertJsonPath('order.proofs.0.uploader_role', 'customer');

        $this->get("/api/admin/orders/{$order->id}/proofs/{$proof->id}")
            ->assertOk()
            ->assertHeader('Content-Type', 'image/webp');

        // Butir 13: Pengaturan Sistem tetap berfungsi
        $this->getJson('/api/admin/settings')->assertOk();
    }
}
