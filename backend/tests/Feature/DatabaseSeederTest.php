<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Conversation;
use App\Models\Order;
use App\Models\PartnerMedia;
use App\Models\PartnerProfile;
use App\Models\PartnerRegistration;
use App\Models\Service;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DatabaseSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_database_seeder_creates_exact_two_partners_zero_customers_one_admin_and_is_idempotent(): void
    {
        $this->seed(DatabaseSeeder::class);
        // Jalankan ulang untuk memastikan idempotensi
        $this->seed(DatabaseSeeder::class);

        $this->assertSame(2, User::where('role', Role::Partner)->count());
        $this->assertSame(0, User::where('role', Role::Customer)->count());
        $this->assertSame(1, User::where('role', Role::Admin)->count());
        $this->assertSame(3, User::count());

        $this->assertSame(0, Order::count());
        $this->assertSame(0, Conversation::count());
        $this->assertSame(6, Service::where('is_published', true)->count());

        $this->assertSame(2, PartnerProfile::where('verification_status', 'verified')->count());
        $this->assertSame(2, PartnerRegistration::where('status', 'approved')->count());
        $this->assertSame(0, PartnerMedia::where('type', 'video')->count());
        $this->assertGreaterThan(0, PartnerMedia::where('type', 'photo')->count());

        $this->assertSame(0, User::whereNull('username')->count());
        $this->assertDatabaseHas('users', [
            'email' => 'admin@qiw.test',
            'role' => Role::Admin->value,
        ]);
        $this->assertDatabaseHas('users', [
            'email' => 'slamet@qiw.test',
            'role' => Role::Partner->value,
        ]);
        $this->assertDatabaseHas('users', [
            'email' => 'dewi@qiw.test',
            'role' => Role::Partner->value,
        ]);
    }
}
