<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Events\OrderProofUploaded;
use App\Jobs\AutoCancelNoShowOrderJob;
use App\Jobs\SettleOrderJob;
use App\Models\Category;
use App\Models\Order;
use App\Models\OrderDurationChangeRequest;
use App\Models\OrderProof;
use App\Models\PartnerProfile;
use App\Models\Service;
use App\Models\ServiceType;
use App\Models\User;
use App\Services\OrderDurationChangeService;
use App\Services\OrderStateService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class OrderDurationApprovalTest extends TestCase
{
    use RefreshDatabase;

    private User $customer;

    private User $partner;

    private Service $service;

    protected function setUp(): void
    {
        parent::setUp();
        Queue::fake();

        $this->customer = User::create([
            'name' => 'Customer Uji',
            'email' => 'duration-customer@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Customer,
            'email_verified_at' => now(),
        ]);
        $this->partner = User::create([
            'name' => 'Mitra Uji',
            'email' => 'duration-partner@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Partner,
            'email_verified_at' => now(),
        ]);
        PartnerProfile::create([
            'user_id' => $this->partner->id,
            'verification_status' => 'verified',
            'verified_at' => now(),
        ]);

        $category = Category::create([
            'name' => 'Perawatan',
            'slug' => 'perawatan',
            'risk_level' => 'low',
        ]);
        $serviceType = ServiceType::create([
            'category_id' => $category->id,
            'name' => 'Teknisi',
            'slug' => 'teknisi',
        ]);
        $this->service = Service::create([
            'user_id' => $this->partner->id,
            'service_type_id' => $serviceType->id,
            'title' => 'Teknisi Rumah',
            'slug' => 'teknisi-rumah-duration-test',
            'description' => 'Uji persetujuan durasi.',
            'area' => 'Yogyakarta',
            'price_amount' => 100000,
            'price_unit' => 'hour',
            'min_duration' => 1,
            'is_published' => true,
        ]);
    }

    public function test_customer_approval_updates_remaining_cash_and_work_stays_blocked_until_response(): void
    {
        $order = $this->createOrder('xendit');
        Sanctum::actingAs($this->partner);

        $this->postJson("/api/partner/orders/{$order->code}/duration-change", [
            'extra_duration' => 2,
        ])->assertCreated()->assertJson([
            'request' => [
                'extra_duration' => 2,
                'extra_amount' => 200000,
                'proposed_total' => 300000,
                'proposed_remaining_amount' => 260000,
            ],
        ]);

        $order->refresh();
        $this->assertSame('waiting_duration_approval', $order->status);
        $this->assertSame(1, $order->duration);
        $this->assertSame(100000, $order->total);
        $this->postJson("/api/partner/orders/{$order->code}/start-work")
            ->assertUnprocessable();

        Sanctum::actingAs($this->customer);
        $this->getJson("/api/orders/{$order->code}")
            ->assertOk()
            ->assertJsonPath('order.status', 'waiting_duration_approval')
            ->assertJsonPath('order.duration_change_request.extra_duration', 2)
            ->assertJsonPath('order.duration_change_request.proposed_total', 300000);
        $this->postJson("/api/orders/{$order->code}/duration-change/respond", [
            'decision' => 'approve',
        ])->assertOk()->assertJson([
            'status' => 'approved',
            'total' => 300000,
            'remaining_amount' => 260000,
        ]);

        $order->refresh();
        $this->assertSame('in_progress', $order->status);
        $this->assertSame(3, $order->duration);
        $this->assertSame(300000, $order->total);
        $this->assertSame(40000, $order->dp_amount);
        $this->assertSame(260000, $order->remaining_amount);
        $this->assertSame(30000, $order->commission_amount);
        $this->assertSame(10000, $order->partner_net_amount);
        $this->assertNotNull($order->customer_proof_deadline);

        Sanctum::actingAs($this->partner);
        $this->getJson("/api/partner/orders/{$order->code}")
            ->assertOk()
            ->assertJsonPath('order.status', 'in_progress');
        Queue::assertPushed(SettleOrderJob::class, fn (SettleOrderJob $job) => $job->orderId === $order->id);
    }

    public function test_customer_rejection_keeps_initial_price_and_partner_can_start_initial_scope(): void
    {
        $order = $this->createOrder('cash');
        Sanctum::actingAs($this->partner);
        $this->postJson("/api/partner/orders/{$order->code}/duration-change", [
            'extra_duration' => 2,
        ])->assertCreated();

        Sanctum::actingAs($this->customer);
        $this->postJson("/api/orders/{$order->code}/duration-change/respond", [
            'decision' => 'reject',
        ])->assertOk()->assertJson(['status' => 'rejected']);

        $order->refresh();
        $this->assertSame('partner_arrived', $order->status);
        $this->assertSame(1, $order->duration);
        $this->assertSame(100000, $order->total);
        $this->assertSame(100000, $order->remaining_amount);
        $this->assertSame('rejected', OrderDurationChangeRequest::firstOrFail()->status);

        Sanctum::actingAs($this->partner);
        $this->postJson("/api/partner/orders/{$order->code}/start-work")
            ->assertOk();
        $this->assertSame('in_progress', $order->fresh()->status);
    }

    public function test_partner_cannot_request_additional_duration_before_customer_confirms_location(): void
    {
        $order = $this->createOrder('cash', customerAtLocation: false);
        Sanctum::actingAs($this->partner);

        $this->postJson("/api/partner/orders/{$order->code}/duration-change", [
            'extra_duration' => 1,
        ])->assertUnprocessable();

        $this->assertSame('partner_arrived', $order->fresh()->status);
        $this->assertDatabaseCount('order_duration_change_requests', 0);
    }

    public function test_expired_request_returns_order_to_arrival_with_initial_price(): void
    {
        $order = $this->createOrder('cash');
        Sanctum::actingAs($this->partner);
        $this->postJson("/api/partner/orders/{$order->code}/duration-change", [
            'extra_duration' => 1,
        ])->assertCreated();

        $changeRequest = OrderDurationChangeRequest::firstOrFail();
        $changeRequest->update(['expires_at' => now()->subSecond()]);

        $this->assertTrue(app(OrderDurationChangeService::class)->expireIfDue($changeRequest->id));
        $this->assertSame('expired', $changeRequest->fresh()->status);
        $this->assertSame('partner_arrived', $order->fresh()->status);
        $this->assertSame(100000, $order->fresh()->total);
    }

    public function test_quote_uses_partner_configured_base_duration(): void
    {
        $this->service->update(['min_duration' => 2]);
        Sanctum::actingAs($this->customer);

        $this->getJson("/api/orders/quote?service_id={$this->service->id}&payment_method=cash")
            ->assertOk()
            ->assertJson([
                'price_unit' => 'hour',
                'duration' => 2,
                'rate' => 100000,
                'total' => 200000,
                'dp_amount' => 0,
            ]);
    }

    public function test_no_show_auto_cancel_does_not_cancel_after_customer_confirms_location(): void
    {
        $order = $this->createOrder('cash');
        $order->update(['waiting_timeout_at' => now()->subMinute()]);

        (new AutoCancelNoShowOrderJob($order->id))->handle(app(OrderStateService::class));

        $this->assertSame('partner_arrived', $order->fresh()->status);
    }

    public function test_partner_completion_requires_both_sides_proof_photos(): void
    {
        $order = $this->createOrder('cash');
        $order->update(['status' => 'in_progress']);
        OrderProof::create([
            'order_id' => $order->id,
            'uploaded_by' => $this->partner->id,
            'kind' => 'partner_completion',
            'path' => 'tests/partner-proof.webp',
            'mime' => 'image/webp',
            'size' => 100,
        ]);

        Sanctum::actingAs($this->partner);
        $this->getJson("/api/partner/orders/{$order->code}")
            ->assertOk()
            ->assertJsonPath('order.partner_proof_uploaded', true)
            ->assertJsonPath('order.customer_proofs_count', 0);

        $this->postJson("/api/partner/orders/{$order->code}/confirm-complete")
            ->assertUnprocessable()
            ->assertJson(['message' => 'Customer harus mengunggah minimal 3 foto bukti terlebih dahulu.']);
        $this->assertFalse($order->fresh()->partner_confirmed);

        foreach (range(1, 3) as $index) {
            OrderProof::create([
                'order_id' => $order->id,
                'uploaded_by' => $this->customer->id,
                'kind' => 'customer_work',
                'path' => "tests/customer-proof-{$index}.webp",
                'mime' => 'image/webp',
                'size' => 100,
            ]);
        }
        $order->update(['customer_proofs_uploaded' => true]);

        $this->getJson("/api/partner/orders/{$order->code}")
            ->assertOk()
            ->assertJsonPath('order.partner_proof_uploaded', true)
            ->assertJsonPath('order.customer_proofs_count', 3);

        $this->postJson("/api/partner/orders/{$order->code}/confirm-complete")
            ->assertOk()
            ->assertJson(['both_confirmed' => true]);
        $this->assertSame('completed', $order->fresh()->status);
    }

    public function test_customer_proof_upload_broadcasts_updated_count_to_order_participants(): void
    {
        $order = $this->createOrder('cash');
        $order->update(['status' => 'in_progress']);
        Storage::fake('local');
        Event::fake([OrderProofUploaded::class]);
        Sanctum::actingAs($this->customer);

        foreach (range(1, 3) as $count) {
            $this->postJson("/api/orders/{$order->code}/proofs/customer", [
                'photo' => UploadedFile::fake()->image("customer-proof-{$count}.jpg"),
            ])->assertCreated()
                ->assertJsonPath('count', $count)
                ->assertJsonPath('requirement_met', $count >= 3);
        }

        Event::assertDispatched(OrderProofUploaded::class, fn (OrderProofUploaded $event): bool =>
            $event->order->code === $order->code
            && $event->customerProofsCount === 3
            && $event->broadcastWith()['customer_proofs_uploaded'] === true
        );
        $this->assertTrue($order->fresh()->customer_proofs_uploaded);
    }

    private function createOrder(string $paymentMethod, bool $customerAtLocation = true): Order
    {
        $dpAmount = $paymentMethod === 'xendit' ? 40000 : 0;

        return Order::create([
            'customer_id' => $this->customer->id,
            'partner_id' => $this->partner->id,
            'service_id' => $this->service->id,
            'service_title' => $this->service->title,
            'price_amount' => 100000,
            'price_unit' => 'hour',
            'duration' => 1,
            'subtotal' => 100000,
            'total' => 100000,
            'payment_method' => $paymentMethod,
            'dp_amount' => $dpAmount,
            'remaining_amount' => 100000 - $dpAmount,
            'commission_rate' => 10,
            'commission_amount' => 10000,
            'partner_net_amount' => $paymentMethod === 'xendit' ? 30000 : 90000,
            'status' => 'partner_arrived',
            'payment_status' => $paymentMethod === 'xendit' ? 'paid' : 'pending',
            'schedule_type' => 'asap',
            'customer_at_location' => $customerAtLocation,
        ]);
    }
}
