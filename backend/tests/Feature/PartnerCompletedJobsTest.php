<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Category;
use App\Models\Order;
use App\Models\PartnerProfile;
use App\Models\Service;
use App\Models\ServiceType;
use App\Models\User;
use App\Services\OrderStateService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PartnerCompletedJobsTest extends TestCase
{
    use RefreshDatabase;

    public function test_completed_order_increments_partner_counter_only_once(): void
    {
        $customer = User::create([
            'name' => 'Pelanggan Uji',
            'email' => 'customer-completed-jobs@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Customer,
        ]);
        $partner = User::create([
            'name' => 'Mitra Uji',
            'email' => 'partner-completed-jobs@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Partner,
        ]);
        $profile = PartnerProfile::create([
            'user_id' => $partner->id,
            'completed_jobs' => 0,
        ]);

        $category = Category::create([
            'name' => 'Kategori Uji',
            'slug' => 'kategori-uji',
            'risk_level' => 'low',
        ]);
        $serviceType = ServiceType::create([
            'category_id' => $category->id,
            'name' => 'Jenis Uji',
            'slug' => 'jenis-uji',
        ]);
        $service = Service::create([
            'user_id' => $partner->id,
            'service_type_id' => $serviceType->id,
            'title' => 'Layanan Uji',
            'slug' => 'layanan-uji',
            'description' => 'Deskripsi layanan uji.',
            'area' => 'Yogyakarta',
            'price_amount' => 100000,
            'price_unit' => 'hour',
            'min_duration' => 1,
        ]);
        $order = Order::create([
            'customer_id' => $customer->id,
            'partner_id' => $partner->id,
            'service_id' => $service->id,
            'service_title' => $service->title,
            'price_amount' => 100000,
            'price_unit' => 'hour',
            'duration' => 1,
            'subtotal' => 100000,
            'total' => 100000,
            'payment_method' => 'cash',
            'remaining_amount' => 100000,
            'commission_rate' => 10,
            'commission_amount' => 10000,
            'partner_net_amount' => 90000,
            'status' => 'in_progress',
        ]);

        $stateService = app(OrderStateService::class);
        $completed = $stateService->transition($order, 'completed', $customer->id);

        $this->assertSame('completed', $completed->status);
        $this->assertSame(1, $profile->fresh()->completed_jobs);

        $stateService->transition($completed, 'completed', $customer->id);

        $this->assertSame(1, $profile->fresh()->completed_jobs);

        $profile->update(['completed_jobs' => 0]);
        $migration = require database_path('migrations/2026_12_17_031500_reconcile_partner_completed_jobs_count.php');
        $migration->up();

        $this->assertSame(1, $profile->fresh()->completed_jobs);
    }
}
