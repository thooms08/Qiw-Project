<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Category;
use App\Models\Order;
use App\Models\PartnerProfile;
use App\Models\Payment;
use App\Models\Service;
use App\Models\ServiceType;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as HttpRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class OrderCheckoutAndXenditTest extends TestCase
{
    use RefreshDatabase;

    private User $customer;

    private User $partner;

    private Service $service;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'xendit.secret_key' => 'xnd_development_test_secret_123456',
            'xendit.callback_token' => 'test_callback_token_abc',
            'xendit.base_url' => 'https://api.xendit.co',
            'xendit.minimum_dp_amount' => 10000,
            'xendit.minimum_order_total_for_dp' => 50000,
        ]);

        $this->customer = User::create([
            'name' => 'Pelanggan Uji',
            'email' => 'customer-test@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Customer,
            'email_verified_at' => now(),
            // Lokasi profil Customer wajib lengkap sejak Tahap B
            'location_province_code' => '34',
            'location_province_name' => 'Daerah Istimewa Yogyakarta',
            'location_regency_code' => '34.71',
            'location_regency_name' => 'Kota Yogyakarta',
            'location_address_detail' => 'Jl. Uji Coba No. 10',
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
            'domicile_address_detail' => 'Alamat rumah rahasia 123',
            'latitude' => -7.7956,
            'longitude' => 110.3695,
        ]);

        $category = Category::create([
            'name' => 'Bangunan',
            'slug' => 'bangunan',
            'risk_level' => 'low',
        ]);

        $serviceType = ServiceType::create([
            'category_id' => $category->id,
            'name' => 'Pekerja Bangunan',
            'slug' => 'pekerja-bangunan',
        ]);

        // Contoh pada gambar pengguna: Rp 180.000 per hari
        $this->service = Service::create([
            'user_id' => $this->partner->id,
            'service_type_id' => $serviceType->id,
            'title' => 'Pekerja Bangunan Harian',
            'slug' => 'pekerja-bangunan-harian',
            'description' => 'Layanan pekerja bangunan berpengalaman.',
            'area' => 'Yogyakarta',
            'price_amount' => 180000,
            'price_unit' => 'day',
            'min_duration' => 1,
            'is_published' => true,
        ]);
    }

    private function validOrderPayload(array $overrides = []): array
    {
        return array_merge([
            'service_id' => $this->service->id,
            'payment_method' => 'xendit',
            'schedule_type' => 'asap',
            'tos_agreed' => true,
            // Lokasi diambil dari profil Customer — tidak perlu kirim dari frontend lagi
        ], $overrides);
    }

    public function test_quote_endpoint_uses_partner_defined_duration_and_calculates_dp(): void
    {
        Sanctum::actingAs($this->customer);

        // Contoh gambar: Rp 180.000 / hari, 1 hari -> total 180.000, DP 72.000, sisa 108.000
        $resDay = $this->getJson("/api/orders/quote?service_id={$this->service->id}&payment_method=xendit");
        $resDay->assertOk()->assertJson([
            'rate' => 180000,
            'price_unit' => 'day',
            'duration' => 1,
            'total' => 180000,
            'dp_amount' => 72000,
            'remaining_amount' => 108000,
            'is_total_valid' => true,
            'is_dp_valid' => true,
        ]);

        // Metode tunai -> DP 0
        $resCash = $this->getJson("/api/orders/quote?service_id={$this->service->id}&payment_method=cash");
        $resCash->assertOk()->assertJson([
            'total' => 180000,
            'dp_amount' => 0,
            'remaining_amount' => 180000,
            'is_dp_valid' => true,
        ]);
    }

    public function test_customer_cannot_override_partner_defined_duration_or_unit(): void
    {
        Sanctum::actingAs($this->customer);

        $this->getJson("/api/orders/quote?service_id={$this->service->id}&payment_method=cash&duration=2&price_unit=hour")
            ->assertUnprocessable();

        $this->postJson('/api/orders', $this->validOrderPayload([
            'duration' => 2,
            'price_unit' => 'hour',
        ]))->assertUnprocessable();

        $this->assertSame(0, Order::count());
    }

    public function test_dp_is_unavailable_below_50000_and_available_at_50000(): void
    {
        Sanctum::actingAs($this->customer);

        $this->service->update(['price_amount' => 49999]);

        $this->getJson("/api/orders/quote?service_id={$this->service->id}&payment_method=xendit")
            ->assertOk()
            ->assertJson([
                'total' => 49999,
                'dp_amount' => 19999,
                'minimum_order_total_for_dp' => 50000,
                'is_dp_available' => false,
                'is_dp_valid' => false,
            ]);

        $this->getJson("/api/orders/quote?service_id={$this->service->id}&payment_method=cash")
            ->assertOk()
            ->assertJson([
                'total' => 49999,
                'is_dp_available' => false,
                'is_dp_valid' => true,
            ]);

        $this->service->update(['price_amount' => 50000]);

        $this->getJson("/api/orders/quote?service_id={$this->service->id}&payment_method=xendit")
            ->assertOk()
            ->assertJson([
                'total' => 50000,
                'dp_amount' => 20000,
                'is_dp_available' => true,
                'is_dp_valid' => true,
            ]);
    }

    public function test_xendit_order_creation_succeeds_with_exact_40_percent_dp_and_no_active_limit(): void
    {
        Http::fake([
            'https://api.xendit.co/v2/invoices' => Http::response([
                'id' => 'inv_xendit_123',
                'invoice_url' => 'https://checkout-staging.xendit.co/web/inv_xendit_123',
                'expiry_date' => now()->addHour()->toISOString(),
            ], 200),
        ]);

        Sanctum::actingAs($this->customer);

        // Buat 4 pesanan aktif sebelumnya (>3) untuk memastikan tidak ada batas pesanan aktif
        for ($i = 0; $i < 4; $i++) {
            $this->postJson('/api/orders', $this->validOrderPayload([
                'payment_method' => 'cash',
                'client_request_id' => "cash-{$i}",
            ]))->assertCreated();
        }

        // Pesanan Xendit: Rp 180.000/hari, 1 hari -> DP Rp 72.000
        $response = $this->postJson('/api/orders', $this->validOrderPayload([
            'client_request_id' => 'xendit-180k',
        ]));

        $response->assertCreated()
            ->assertJson([
                'status' => 'waiting_payment',
                'total' => 180000,
                'dp_amount' => 72000,
                'remaining_amount' => 108000,
                'invoice_url' => 'https://checkout-staging.xendit.co/web/inv_xendit_123',
            ]);

        $order = Order::where('code', $response->json('order_code'))->firstOrFail();

        Http::assertSent(function (HttpRequest $request) use ($order) {
            return $request->url() === 'https://api.xendit.co/v2/invoices'
                && $request['amount'] === 72000
                && $request['currency'] === 'IDR'
                && str_ends_with(
                    $request['success_redirect_url'],
                    "/beranda/pesanan/{$order->code}?payment=success",
                )
                && str_ends_with(
                    $request['failure_redirect_url'],
                    "/beranda/pesanan/{$order->code}?payment=failed",
                );
        });

        $this->assertSame(72000, $order->dp_amount);
        $this->assertSame(108000, $order->remaining_amount);

        // Klik ganda dengan client_request_id sama mengembalikan order yang sama tanpa membuat order baru
        $duplicate = $this->postJson('/api/orders', $this->validOrderPayload([
            'client_request_id' => 'xendit-180k',
        ]));
        $duplicate->assertCreated()->assertJson(['order_code' => $order->code]);
        $this->assertSame(5, Order::where('customer_id', $this->customer->id)->count());
    }

    public function test_customer_order_list_repairs_paid_orders_left_waiting_for_payment(): void
    {
        Http::fake([
            'https://api.xendit.co/v2/invoices' => Http::response([
                'id' => 'inv_paid_but_stale',
                'invoice_url' => 'https://checkout-staging.xendit.co/web/inv_paid_but_stale',
            ], 200),
        ]);
        Sanctum::actingAs($this->customer);

        $created = $this->postJson('/api/orders', $this->validOrderPayload())->assertCreated();
        $order = Order::where('code', $created->json('order_code'))->firstOrFail();
        $order->update(['payment_status' => 'paid']);
        $order->payments()->firstOrFail()->update(['status' => 'paid', 'paid_at' => now()]);

        $this->getJson('/api/orders?tab=pending')
            ->assertOk()
            ->assertJsonPath('data.0.status', 'waiting_confirmation')
            ->assertJsonPath('data.0.payment_status', 'paid');

        $this->assertDatabaseHas('order_status_histories', [
            'order_id' => $order->id,
            'from_status' => 'waiting_payment',
            'to_status' => 'waiting_confirmation',
        ]);
    }

    public function test_rejects_dp_when_order_total_is_below_50000_without_calling_xendit(): void
    {
        Http::fake();
        Sanctum::actingAs($this->customer);

        $cheap = Service::create([
            'user_id' => $this->partner->id,
            'service_type_id' => $this->service->service_type_id,
            'title' => 'Jasa Murah',
            'slug' => 'jasa-murah',
            'description' => 'Tes minimum DP.',
            'area' => 'Yogyakarta',
            'price_amount' => 10000,
            'price_unit' => 'day',
            'min_duration' => 1,
            'is_published' => true,
        ]);

        $response = $this->postJson('/api/orders', $this->validOrderPayload([
            'service_id' => $cheap->id,
        ]));

        $response->assertStatus(422)->assertJson([
            'message' => 'DP hanya tersedia untuk total pesanan minimal Rp 50.000. Gunakan metode pembayaran tunai.',
            'minimum_order_total_for_dp' => 50000,
            'dp_amount' => 4000,
        ]);
        Http::assertNothingSent();
        $this->assertSame(0, Order::count());
    }

    public function test_cash_order_below_50000_cannot_be_switched_to_dp(): void
    {
        Http::fake();
        $order = Order::create([
            'customer_id' => $this->customer->id,
            'partner_id' => $this->partner->id,
            'service_id' => $this->service->id,
            'service_title' => 'Layanan Murah',
            'price_amount' => 10000,
            'price_unit' => 'day',
            'duration' => 1,
            'subtotal' => 10000,
            'total' => 10000,
            'payment_method' => 'cash',
            'dp_amount' => 0,
            'remaining_amount' => 10000,
            'commission_rate' => 10,
            'commission_amount' => 1000,
            'partner_net_amount' => 9000,
            'status' => 'waiting_confirmation',
            'payment_status' => 'pending',
        ]);
        Sanctum::actingAs($this->customer);

        $this->postJson("/api/orders/{$order->code}/switch-to-dp")
            ->assertUnprocessable()
            ->assertJsonPath('minimum_order_total_for_dp', 50000);

        $this->assertSame('cash', $order->fresh()->payment_method);
        Http::assertNothingSent();
    }

    public function test_legacy_dp_order_below_50000_cannot_continue_payment(): void
    {
        Http::fake();
        $order = Order::create([
            'customer_id' => $this->customer->id,
            'partner_id' => $this->partner->id,
            'service_id' => $this->service->id,
            'service_title' => 'Layanan Murah',
            'price_amount' => 10000,
            'price_unit' => 'day',
            'duration' => 1,
            'subtotal' => 10000,
            'total' => 10000,
            'payment_method' => 'xendit',
            'dp_amount' => 4000,
            'remaining_amount' => 6000,
            'commission_rate' => 10,
            'commission_amount' => 1000,
            'partner_net_amount' => 3000,
            'status' => 'waiting_payment',
            'payment_status' => 'pending',
            'payment_deadline' => now()->addHour(),
        ]);
        Sanctum::actingAs($this->customer);

        $this->postJson("/api/orders/{$order->code}/continue-payment")
            ->assertUnprocessable()
            ->assertJsonPath('minimum_order_total_for_dp', 50000);

        $this->assertSame(4000, $order->fresh()->dp_amount);
        Http::assertNothingSent();
    }

    public function test_misconfigured_base_url_pointing_to_app_url_fails_fast_without_self_loop_or_half_order(): void
    {
        Http::fake();
        config([
            'app.url' => 'https://example-ngrok.ngrok-free.dev',
            'xendit.base_url' => 'https://example-ngrok.ngrok-free.dev',
        ]);

        Sanctum::actingAs($this->customer);

        $response = $this->postJson('/api/orders', $this->validOrderPayload());

        $response->assertStatus(503)
            ->assertJson(['error_category' => 'config']);
        Http::assertNothingSent();
        $this->assertSame(0, Order::count());
        $this->assertSame(0, Payment::count());
    }

    public function test_xendit_connection_timeout_returns_503_and_allows_clean_retry(): void
    {
        Sanctum::actingAs($this->customer);

        Http::fake([
            'https://api.xendit.co/v2/invoices' => Http::sequence()
                ->pushFailedConnection('cURL error 28: Operation timed out')
                ->push([
                    'id' => 'inv_retry_ok',
                    'invoice_url' => 'https://checkout-staging.xendit.co/web/inv_retry_ok',
                ], 200),
        ]);

        $connRes = $this->postJson('/api/orders', $this->validOrderPayload(['client_request_id' => 'retry-conn']));
        $connRes->assertStatus(503)->assertJson([
            'error_category' => 'timeout',
            'message' => 'Layanan pembayaran tidak dapat dihubungi. Coba lagi dalam beberapa saat.',
        ]);
        $this->assertSame(0, Order::count());
        $this->assertSame(0, Payment::count());

        // Coba ulang berhasil dan hanya ada 1 order
        $okRes = $this->postJson('/api/orders', $this->validOrderPayload(['client_request_id' => 'retry-conn']));
        $okRes->assertCreated();
        $this->assertSame(1, Order::count());
        $this->assertSame(1, Payment::count());
    }

    public function test_xendit_401_and_400_return_categorized_safe_messages_and_leave_no_half_order(): void
    {
        Sanctum::actingAs($this->customer);

        Http::fake([
            'https://api.xendit.co/v2/invoices' => Http::sequence()
                ->push(['error_code' => 'INVALID_API_KEY', 'message' => 'Invalid API key'], 401)
                ->push(['error_code' => 'API_VALIDATION_ERROR', 'message' => 'Invalid redirect url'], 400),
        ]);

        $authRes = $this->postJson('/api/orders', $this->validOrderPayload(['client_request_id' => 'auth-fail']));
        $authRes->assertStatus(503)->assertJson([
            'error_category' => 'auth',
            'message' => 'Konfigurasi izin layanan pembayaran bermasalah. Hubungi administrator.',
        ]);
        $this->assertSame(0, Order::count());

        $valRes = $this->postJson('/api/orders', $this->validOrderPayload(['client_request_id' => 'val-fail']));
        $valRes->assertStatus(422)->assertJson([
            'error_category' => 'validation',
        ]);
        $this->assertSame(0, Order::count());
    }

    public function test_diagnostic_logs_never_contain_secret_key_or_callback_token(): void
    {
        Log::spy();
        Http::fake([
            'https://api.xendit.co/v2/invoices' => Http::response([
                'error_code' => 'API_VALIDATION_ERROR',
                'message' => 'Bad payload',
            ], 400),
        ]);

        Sanctum::actingAs($this->customer);
        $this->postJson('/api/orders', $this->validOrderPayload())->assertStatus(422);

        Log::shouldHaveReceived('error')->withArgs(function (string $message, array $context = []) {
            $serialized = json_encode($context);

            return str_contains($message, 'Xendit createInvoice')
                && ($context['http_status'] ?? null) === 400
                && ($context['amount'] ?? null) === 72000
                && ! str_contains($serialized, 'xnd_development_test_secret_123456')
                && ! str_contains($serialized, 'test_callback_token_abc');
        });
    }

    public function test_webhook_unknown_external_id_returns_200_and_rejects_invalid_token_and_processes_valid_paid_idempotently(): void
    {
        // Token salah -> 401
        $this->withHeaders(['x-callback-token' => 'wrong_token'])
            ->postJson('/api/xendit/webhook/invoice', [
                'id' => 'evt_bad',
                'external_id' => 'invoice_123124123',
                'status' => 'PAID',
            ])
            ->assertStatus(401);

        // Uji webhook dari dashboard Xendit (external_id tidak dikenal) -> 200 tanpa efek samping
        $this->withHeaders(['x-callback-token' => 'test_callback_token_abc'])
            ->postJson('/api/xendit/webhook/invoice', [
                'id' => 'evt_test_dashboard',
                'external_id' => 'invoice_123124123',
                'status' => 'PAID',
            ])
            ->assertOk()
            ->assertJson(['message' => 'Unknown external_id.']);

        // Buat order Xendit nyata lalu proses webhook PAID
        Http::fake([
            'https://api.xendit.co/v2/invoices' => Http::response([
                'id' => 'inv_live_1',
                'invoice_url' => 'https://checkout-staging.xendit.co/web/inv_live_1',
            ], 200),
            'https://api.xendit.co/v2/invoices/inv_live_1' => Http::response([
                'id' => 'inv_live_1',
                'status' => 'PAID',
                'paid_amount' => 72000,
                'payment_channel' => 'QRIS',
                'payment_method' => 'QRIS',
            ], 200),
        ]);

        Sanctum::actingAs($this->customer);
        $created = $this->postJson('/api/orders', $this->validOrderPayload())->assertCreated();
        $order = Order::where('code', $created->json('order_code'))->firstOrFail();
        $payment = $order->payments()->firstOrFail();

        $webhookPayload = [
            'id' => 'evt_paid_1',
            'external_id' => $payment->xendit_external_id,
            'status' => 'PAID',
            'paid_amount' => 72000,
            'payment_channel' => 'QRIS',
            'payment_method' => 'QRIS',
        ];

        $this->withHeaders(['x-callback-token' => 'test_callback_token_abc'])
            ->postJson('/api/xendit/webhook/invoice', $webhookPayload)
            ->assertOk()
            ->assertJson(['message' => 'OK']);

        $order->refresh();
        $this->assertSame('waiting_confirmation', $order->status);
        $this->assertSame('paid', $order->payment_status);

        // Webhook duplikat -> idempoten
        $this->withHeaders(['x-callback-token' => 'test_callback_token_abc'])
            ->postJson('/api/xendit/webhook/invoice', $webhookPayload)
            ->assertOk()
            ->assertJson(['message' => 'Already processed.']);
    }

    public function test_continue_payment_fixes_legacy_zero_dp_order_and_handles_xendit_error_cleanly(): void
    {
        Http::fake([
            'https://api.xendit.co/v2/invoices' => Http::sequence()
                ->push(['error_code' => 'API_VALIDATION_ERROR', 'message' => 'Test reject'], 400)
                ->push([
                    'id' => 'inv_recovered_72k',
                    'invoice_url' => 'https://checkout-staging.xendit.co/web/inv_recovered_72k',
                ], 200),
        ]);

        $order = Order::create([
            'customer_id' => $this->customer->id,
            'partner_id' => $this->partner->id,
            'service_id' => $this->service->id,
            'service_title' => $this->service->title,
            'price_amount' => 180000,
            'price_unit' => 'day',
            'duration' => 1,
            'subtotal' => 180000,
            'total' => 180000,
            'payment_method' => 'xendit',
            'dp_amount' => 0,
            'remaining_amount' => 180000,
            'commission_rate' => 10,
            'commission_amount' => 18000,
            'partner_net_amount' => 54000,
            'status' => 'waiting_payment',
            'payment_status' => 'pending',
            'payment_deadline' => now()->addHour(),
        ]);

        Sanctum::actingAs($this->customer);

        // Pertama gagal 422 (tidak 500!) dan tetap mengoreksi dp_amount menjadi 72.000
        $this->postJson("/api/orders/{$order->code}/continue-payment")
            ->assertStatus(422);

        $order->refresh();
        $this->assertSame(72000, $order->dp_amount);
        $this->assertSame(108000, $order->remaining_amount);

        // Kedua berhasil membuat invoice senilai 72.000
        $this->postJson("/api/orders/{$order->code}/continue-payment")
            ->assertOk()
            ->assertJson(['invoice_url' => 'https://checkout-staging.xendit.co/web/inv_recovered_72k']);

        Http::assertSent(fn (HttpRequest $req) => $req['amount'] === 72000);
    }

    public function test_regression_cash_order_cancel_and_service_detail_work(): void
    {
        Sanctum::actingAs($this->customer);

        // Detail layanan katalog
        $this->getJson("/api/services/{$this->service->slug}")
            ->assertOk()
            ->assertJsonPath('service.price.per_day', 180000);

        // Buat pesanan tunai
        $created = $this->postJson('/api/orders', $this->validOrderPayload(['payment_method' => 'cash']))
            ->assertCreated()
            ->assertJson([
                'status' => 'waiting_confirmation',
                'dp_amount' => 0,
                'remaining_amount' => 180000,
                'invoice_url' => null,
            ]);

        $code = $created->json('order_code');

        // Detail & batalkan pesanan tunai
        $this->getJson("/api/orders/{$code}")->assertOk();
        $this->postJson("/api/orders/{$code}/cancel", ['reason_code' => 'reschedule'])->assertOk();
    }

    public function test_public_service_detail_does_not_expose_partner_domicile_or_precise_coordinates(): void
    {
        $this->getJson("/api/services/{$this->service->slug}")
            ->assertOk()
            ->assertJsonMissingPath('service.partner.latitude')
            ->assertJsonMissingPath('service.partner.longitude')
            ->assertJsonMissingPath('partner.address');
    }
}
