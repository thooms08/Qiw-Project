<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\AdminAuditLog;
use App\Models\Category;
use App\Models\Order;
use App\Models\PartnerAddressChangeRequest;
use App\Models\PartnerProfile;
use App\Models\Service;
use App\Models\ServiceType;
use App\Models\User;
use App\Models\UserNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PartnerAddressChangeTest extends TestCase
{
    use RefreshDatabase;

    private User $partner;

    private User $admin;

    private User $customer;

    private PartnerProfile $profile;

    protected function setUp(): void
    {
        parent::setUp();

        $this->partner = User::create([
            'name' => 'Mitra Alamat',
            'email' => 'mitra-addr@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Partner,
            'email_verified_at' => now(),
        ]);

        $this->profile = PartnerProfile::create([
            'user_id' => $this->partner->id,
            'service_type' => 'Kuli Bangunan',
            'verification_status' => 'verified',
            'ktp_province_code' => '34',
            'ktp_province_name' => 'DI Yogyakarta',
            'ktp_regency_code' => '34.71',
            'ktp_regency_name' => 'Kota Yogyakarta',
            'ktp_address_detail' => 'Jl. KTP Lama No. 1',
            'domicile_same_as_ktp' => false,
            'domicile_province_code' => '34',
            'domicile_province_name' => 'DI Yogyakarta',
            'domicile_regency_code' => '34.71',
            'domicile_regency_name' => 'Kota Yogyakarta',
            'domicile_address_detail' => 'Jl. Domisili Lama No. 10',
            'latitude' => -7.7956,
            'longitude' => 110.3695,
        ]);

        $this->admin = User::create([
            'name' => 'Admin Alamat',
            'email' => 'admin-addr@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Admin,
            'email_verified_at' => now(),
        ]);

        $this->customer = User::create([
            'name' => 'Customer Alamat',
            'email' => 'cust-addr@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Customer,
            'email_verified_at' => now(),
        ]);
    }

    private function validPayload(): array
    {
        return [
            'province_code' => '34',
            'province_name' => 'DI Yogyakarta',
            'regency_code' => '34.04',
            'regency_name' => 'Kabupaten Sleman',
            'district_code' => '34.04.07',
            'district_name' => 'Depok',
            'village_code' => '34.04.07.2001',
            'village_name' => 'Caturtunggal',
            'address_detail' => 'Jl. Domisili Baru No. 88',
            'postal_code' => '55281',
            'latitude' => -7.7681,
            'longitude' => 110.3882,
        ];
    }

    public function test_partner_submit_keeps_old_address_active_and_blocks_second_pending(): void
    {
        Sanctum::actingAs($this->partner);

        $res = $this->postJson('/api/partner/address-changes', $this->validPayload())
            ->assertCreated()
            ->assertJsonPath('request.status', 'pending');

        // Alamat lama tetap aktif sebelum disetujui Admin
        $this->profile->refresh();
        $this->assertSame('Jl. Domisili Lama No. 10', $this->profile->domicile_address_detail);
        $this->assertEqualsWithDelta(-7.7956, (float) $this->profile->latitude, 0.0001);

        // Pengajuan kedua saat masih pending ditolak
        $this->postJson('/api/partner/address-changes', $this->validPayload())
            ->assertStatus(422);

        // Mitra dapat membatalkan pengajuan pending
        $id = $res->json('request.id');
        $this->postJson("/api/partner/address-changes/{$id}/cancel")
            ->assertOk()
            ->assertJsonPath('request.status', 'cancelled');

        // Setelah dibatalkan, Mitra boleh mengajukan lagi
        $this->postJson('/api/partner/address-changes', $this->validPayload())
            ->assertCreated();
    }

    public function test_admin_approve_updates_domicile_preserves_ktp_and_active_orders_and_logs_audit(): void
    {
        $cat = Category::create(['name' => 'Umum', 'slug' => 'umum-a', 'risk_level' => 'low']);
        $type = ServiceType::create(['category_id' => $cat->id, 'name' => 'Kuli', 'slug' => 'kuli-a']);
        $svc = Service::create([
            'user_id' => $this->partner->id,
            'service_type_id' => $type->id,
            'title' => 'Bangun Tembok',
            'slug' => 'bangun-tembok',
            'description' => 'Kerja bangunan',
            'price_amount' => 100000,
            'price_unit' => 'hour',
            'min_duration' => 1,
            'is_published' => true,
        ]);

        // Order yang sedang berjalan dengan ETA tersimpan
        $activeOrder = Order::create([
            'customer_id' => $this->customer->id,
            'partner_id' => $this->partner->id,
            'service_id' => $svc->id,
            'service_title' => 'Bangun Tembok',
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
            'status' => 'on_the_way',
            'eta_minutes' => 25,
        ]);

        Sanctum::actingAs($this->partner);
        $reqId = $this->postJson('/api/partner/address-changes', $this->validPayload())
            ->assertCreated()
            ->json('request.id');

        // Customer biasa tidak boleh akses endpoint Admin
        Sanctum::actingAs($this->customer);
        $this->postJson("/api/admin/address-changes/{$reqId}/approve")->assertForbidden();

        // Admin menyetujui
        Sanctum::actingAs($this->admin);
        $this->postJson("/api/admin/address-changes/{$reqId}/approve")
            ->assertOk()
            ->assertJsonPath('request.status', 'approved');

        // Klik ganda ditolak 409 (race-condition safe)
        $this->postJson("/api/admin/address-changes/{$reqId}/approve")
            ->assertStatus(409);

        // Domisili & koordinat Mitra diperbarui, KTP tetap terkunci
        $this->profile->refresh();
        $this->assertSame('Jl. Domisili Baru No. 88', $this->profile->domicile_address_detail);
        $this->assertSame('Kabupaten Sleman', $this->profile->domicile_regency_name);
        $this->assertEqualsWithDelta(-7.7681, (float) $this->profile->latitude, 0.0001);
        $this->assertSame('Jl. KTP Lama No. 1', $this->profile->ktp_address_detail);

        // Order berjalan tidak berubah ETA-nya
        $this->assertSame(25, $activeOrder->fresh()->eta_minutes);

        // Tercatat di audit log & notifikasi dikirim ke Mitra
        $this->assertTrue(
            AdminAuditLog::where('action', 'partner_address_change.approved')
                ->where('target_id', $reqId)
                ->exists()
        );
        $this->assertTrue(
            UserNotification::where('user_id', $this->partner->id)
                ->where('type', 'address_change_approved')
                ->exists()
        );
    }

    public function test_admin_reject_requires_reason_keeps_old_address_and_notifies_partner(): void
    {
        Sanctum::actingAs($this->partner);
        $reqId = $this->postJson('/api/partner/address-changes', $this->validPayload())
            ->assertCreated()
            ->json('request.id');

        Sanctum::actingAs($this->admin);

        // Tanpa alasan -> 422
        $this->postJson("/api/admin/address-changes/{$reqId}/reject", [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['rejection_reason']);

        // Dengan alasan -> ditolak
        $this->postJson("/api/admin/address-changes/{$reqId}/reject", [
            'rejection_reason' => 'Titik koordinat tidak sesuai dengan kelurahan yang diisi.',
        ])
            ->assertOk()
            ->assertJsonPath('request.status', 'rejected');

        // Alamat lama tetap utuh
        $this->assertSame('Jl. Domisili Lama No. 10', $this->profile->fresh()->domicile_address_detail);

        // Audit log & notifikasi penolakan terkirim
        $this->assertTrue(
            AdminAuditLog::where('action', 'partner_address_change.rejected')
                ->where('target_id', $reqId)
                ->exists()
        );
        $this->assertTrue(
            UserNotification::where('user_id', $this->partner->id)
                ->where('type', 'address_change_rejected')
                ->exists()
        );

        // Mitra melihat status ditolak & alasannya di halaman profil
        Sanctum::actingAs($this->partner);
        $this->getJson('/api/partner/address-changes')
            ->assertOk()
            ->assertJsonPath('latest_request.status', 'rejected')
            ->assertJsonPath('latest_request.rejection_reason', 'Titik koordinat tidak sesuai dengan kelurahan yang diisi.');
    }
}
