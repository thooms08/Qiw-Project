<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Category;
use App\Models\Order;
use App\Models\PartnerProfile;
use App\Models\Review;
use App\Models\Service;
use App\Models\ServiceType;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ReviewTest extends TestCase
{
    use RefreshDatabase;

    private User $customer;

    private User $partner;

    private Service $service;

    protected function setUp(): void
    {
        parent::setUp();

        $this->customer = User::create([
            'name' => 'Pelanggan Uji',
            'email' => 'customer-test@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Customer,
            'email_verified_at' => now(),
            'location_province_code' => '34',
            'location_province_name' => 'DI Yogyakarta',
            'location_regency_code' => '34.71',
            'location_regency_name' => 'Kota Yogyakarta',
            'location_address_detail' => 'Jl. Uji No. 1',
            'location_latitude' => -7.7956,
            'location_longitude' => 110.3695,
        ]);

        $this->partner = User::create([
            'name' => 'Mitra Uji',
            'email' => 'partner-test@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Partner,
            'email_verified_at' => now(),
        ]);

        PartnerProfile::create([
            'user_id' => $this->partner->id,
            'verification_status' => 'verified',
            'verified_at' => now(),
        ]);

        $category = Category::create(['name' => 'Bangunan', 'slug' => 'bangunan', 'risk_level' => 'low']);
        $serviceType = ServiceType::create(['category_id' => $category->id, 'name' => 'Tukang', 'slug' => 'tukang']);

        $this->service = Service::create([
            'user_id' => $this->partner->id,
            'service_type_id' => $serviceType->id,
            'title' => 'Layanan Uji',
            'slug' => 'layanan-uji',
            'description' => 'Deskripsi uji',
            'area' => 'Yogyakarta',
            'price_amount' => 100000,
            'price_unit' => 'day',
            'min_duration' => 1,
            'is_published' => true,
        ]);
    }

    private function makeCompletedOrder(): Order
    {
        return Order::create([
            'customer_id' => $this->customer->id,
            'partner_id' => $this->partner->id,
            'service_id' => $this->service->id,
            'service_title' => 'Layanan Uji',
            'price_amount' => 100000,
            'price_unit' => 'day',
            'duration' => 1,
            'subtotal' => 100000,
            'total' => 100000,
            'payment_method' => 'cash',
            'dp_amount' => 0,
            'remaining_amount' => 100000,
            'commission_rate' => 10,
            'commission_amount' => 10000,
            'partner_net_amount' => 90000,
            'status' => 'completed',
            'payment_status' => 'pending',
            'schedule_type' => 'asap',
            'tos_version' => '1.0',
            'tos_agreed_at' => now(),
            'partner_response_deadline' => now()->addMinutes(15),
            'settlement_done' => true,
            'flagged_for_review' => true,
        ]);
    }

    public function test_customer_can_post_review_for_completed_order(): void
    {
        $order = $this->makeCompletedOrder();
        Sanctum::actingAs($this->customer);

        $response = $this->postJson("/api/orders/{$order->code}/review", [
            'rating' => 5,
            'comment' => 'Pekerjaan sangat memuaskan.',
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('review.rating', 5)
            ->assertJsonPath('message', 'Ulasan berhasil disimpan.');

        $this->assertDatabaseHas('reviews', [
            'order_id' => $order->id,
            'service_id' => $this->service->id,
            'user_id' => $this->customer->id,
            'rating' => 5,
        ]);
    }

    public function test_customer_cannot_review_active_order(): void
    {
        $order = $this->makeCompletedOrder();
        $order->update(['status' => 'in_progress']);

        Sanctum::actingAs($this->customer);

        $this->postJson("/api/orders/{$order->code}/review", ['rating' => 4])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Ulasan hanya dapat diberikan setelah pesanan selesai.');
    }

    public function test_customer_cannot_review_twice(): void
    {
        $order = $this->makeCompletedOrder();

        Review::create([
            'service_id' => $this->service->id,
            'user_id' => $this->customer->id,
            'order_id' => $order->id,
            'rating' => 4,
        ]);

        Sanctum::actingAs($this->customer);

        $this->postJson("/api/orders/{$order->code}/review", ['rating' => 5])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Kamu sudah memberi ulasan untuk pesanan ini.');
    }

    public function test_partner_cannot_post_review(): void
    {
        $order = $this->makeCompletedOrder();
        Sanctum::actingAs($this->partner);

        // Mitra bukan Customer, diblokir sebelum sampai cek status
        $this->postJson("/api/orders/{$order->code}/review", ['rating' => 5])
            ->assertStatus(403);
    }

    public function test_other_customer_cannot_review(): void
    {
        $order = $this->makeCompletedOrder();

        $other = User::create([
            'name' => 'Customer Lain',
            'email' => 'other@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Customer,
            'email_verified_at' => now(),
        ]);

        Sanctum::actingAs($other);

        $this->postJson("/api/orders/{$order->code}/review", ['rating' => 5])
            ->assertStatus(403);
    }

    public function test_show_returns_null_review_and_can_review_true_before_reviewed(): void
    {
        $order = $this->makeCompletedOrder();
        Sanctum::actingAs($this->customer);

        $this->getJson("/api/orders/{$order->code}/review")
            ->assertStatus(200)
            ->assertJsonPath('review', null)
            ->assertJsonPath('can_review', true);
    }

    public function test_show_returns_review_and_can_review_false_after_reviewed(): void
    {
        $order = $this->makeCompletedOrder();

        Review::create([
            'service_id' => $this->service->id,
            'user_id' => $this->customer->id,
            'order_id' => $order->id,
            'rating' => 4,
            'comment' => 'Bagus.',
        ]);

        Sanctum::actingAs($this->customer);

        $this->getJson("/api/orders/{$order->code}/review")
            ->assertStatus(200)
            ->assertJsonPath('review.rating', 4)
            ->assertJsonPath('can_review', false);
    }

    public function test_order_detail_includes_review_and_can_review(): void
    {
        $order = $this->makeCompletedOrder();
        Sanctum::actingAs($this->customer);

        $response = $this->getJson("/api/orders/{$order->code}");
        $response->assertStatus(200)
            ->assertJsonPath('order.can_review', true)
            ->assertJsonPath('order.review', null);
    }

    public function test_rating_must_be_between_1_and_5(): void
    {
        $order = $this->makeCompletedOrder();
        Sanctum::actingAs($this->customer);

        $this->postJson("/api/orders/{$order->code}/review", ['rating' => 0])
            ->assertStatus(422);

        $this->postJson("/api/orders/{$order->code}/review", ['rating' => 6])
            ->assertStatus(422);
    }
}
