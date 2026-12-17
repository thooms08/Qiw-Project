<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Jobs\ProcessRefundJob;
use App\Models\Category;
use App\Models\Order;
use App\Models\PartnerBankAccount;
use App\Models\PartnerLedger;
use App\Models\Payment;
use App\Models\Refund;
use App\Models\Service;
use App\Models\ServiceType;
use App\Models\User;
use App\Models\Withdrawal;
use App\Services\XenditService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminRefundReviewTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_reject_manual_refund_and_customer_gets_reason(): void
    {
        [$admin, $customer, $order, $refund] = $this->createManualRefund();
        Sanctum::actingAs($admin);

        $this->postJson("/api/admin/refunds/{$refund->id}/reject", [
            'reason' => 'Transaksi ini tidak memenuhi syarat pengembalian.',
        ])->assertOk()
            ->assertJsonPath('status', 'rejected');

        $refund->refresh();
        $this->assertSame('rejected', $refund->status);
        $this->assertSame($admin->id, $refund->reviewed_by);
        $this->assertSame('Transaksi ini tidak memenuhi syarat pengembalian.', $refund->rejection_reason);
        $this->assertSame('paid', $order->fresh()->payment_status);
        $this->assertDatabaseHas('user_notifications', [
            'user_id' => $customer->id,
            'type' => 'refund_rejected',
        ]);
        $this->assertDatabaseHas('admin_audit_logs', [
            'admin_id' => $admin->id,
            'action' => 'refund.manual_rejected',
            'target_id' => $refund->id,
        ]);
    }

    public function test_admin_confirmation_requires_reference_and_marks_order_refunded(): void
    {
        [$admin, $customer, $order, $refund] = $this->createManualRefund();
        Sanctum::actingAs($admin);

        $this->postJson("/api/admin/refunds/{$refund->id}/mark-done", [
            'admin_reference' => 'RFND-123456',
            'admin_note' => 'Dana dikembalikan melalui transfer.',
        ])->assertOk()
            ->assertJsonPath('status', 'succeeded');

        $this->assertSame('succeeded', $refund->fresh()->status);
        $this->assertSame('refunded', $order->fresh()->payment_status);
        $this->assertSame('refunded', $order->fresh()->status);
        $this->assertDatabaseHas('user_notifications', [
            'user_id' => $customer->id,
            'type' => 'refund_done',
        ]);
    }

    public function test_dashboard_counts_pending_refunds_and_withdrawals(): void
    {
        [$admin, , , $refund] = $this->createManualRefund();
        $partner = User::create([
            'name' => 'Mitra Antrean',
            'email' => 'pending-withdrawal-'.uniqid().'@qiw.test',
            'password' => bcrypt('password'),
            'role' => Role::Partner,
        ]);
        $account = PartnerBankAccount::create([
            'user_id' => $partner->id,
            'channel_code' => 'BCA',
            'channel_category' => 'bank',
            'account_number_encrypted' => PartnerBankAccount::encryptAccountNumber('1234567890'),
            'account_number_last4' => '7890',
            'account_holder_name' => 'Mitra Antrean',
        ]);
        PartnerLedger::addEntry(
            partnerId: $partner->id,
            orderId: null,
            type: 'commission',
            amount: 100000,
            description: 'Saldo pengujian.',
            idempotencyKey: 'dashboard-count-balance-'.$partner->id,
        );
        Withdrawal::create([
            'partner_id' => $partner->id,
            'bank_account_id' => $account->id,
            'channel_code' => 'BCA',
            'channel_category' => 'bank',
            'account_number_last4' => '7890',
            'account_holder_name' => 'Mitra Antrean',
            'amount' => 60000,
            'fee' => 0,
            'net_amount' => 60000,
            'status' => 'submitted',
            'xendit_idempotency_key' => 'dashboard-xendit-'.$partner->id,
            'idempotency_key' => 'dashboard-withdrawal-'.$partner->id,
        ]);

        Sanctum::actingAs($admin);
        $this->getJson('/api/admin/dashboard')
            ->assertOk()
            ->assertJsonPath('summary.pending_manual_refunds_count', 1)
            ->assertJsonPath('summary.pending_withdrawals_count', 1);
        $this->assertSame('manual', $refund->fresh()->status);
    }

    public function test_manual_refund_creation_notifies_admin_once_for_realtime_badge(): void
    {
        [$admin, , $order, $refund] = $this->createManualRefund(status: 'pending');
        config(['xendit.secret_key' => '']);

        $job = new ProcessRefundJob($order->id);
        $job->handle(app(XenditService::class));
        $job->handle(app(XenditService::class));

        $this->assertSame('manual', $refund->fresh()->status);
        $this->assertSame('refund_manual', $order->fresh()->payment_status);
        $this->assertDatabaseCount('user_notifications', 1);
        $this->assertDatabaseHas('user_notifications', [
            'user_id' => $admin->id,
            'type' => 'refund_manual_pending',
        ]);
    }

    /**
     * @return array{User, User, Order, Refund}
     */
    private function createManualRefund(string $status = 'manual'): array
    {
        $admin = $this->createUser(Role::Admin);
        $customer = $this->createUser(Role::Customer);
        $partner = $this->createUser(Role::Partner);
        $category = Category::create([
            'name' => 'Kategori Refund',
            'slug' => 'kategori-refund-'.uniqid(),
            'risk_level' => 'low',
        ]);
        $serviceType = ServiceType::create([
            'category_id' => $category->id,
            'name' => 'Jenis Refund',
            'slug' => 'jenis-refund-'.uniqid(),
        ]);
        $service = Service::create([
            'user_id' => $partner->id,
            'service_type_id' => $serviceType->id,
            'title' => 'Layanan Refund',
            'slug' => 'layanan-refund-'.uniqid(),
            'description' => 'Pengujian refund manual.',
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
            'payment_method' => 'xendit',
            'dp_amount' => 40000,
            'remaining_amount' => 60000,
            'commission_rate' => 10,
            'commission_amount' => 10000,
            'partner_net_amount' => 30000,
            'status' => 'cancelled',
            'payment_status' => 'refund_manual',
        ]);
        $payment = Payment::create([
            'order_id' => $order->id,
            'xendit_external_id' => 'refund-payment-'.$order->id,
            'idempotency_key' => 'refund-payment-key-'.$order->id,
            'amount' => 40000,
            'status' => 'paid',
        ]);
        $refund = Refund::create([
            'order_id' => $order->id,
            'payment_id' => $payment->id,
            'idempotency_key' => 'refund-key-'.$order->id,
            'amount' => 40000,
            'reason' => 'ORDER_CANCELLED',
            'status' => $status,
        ]);

        return [$admin, $customer, $order, $refund];
    }

    private function createUser(Role $role): User
    {
        return User::create([
            'name' => ucfirst($role->value).' Refund',
            'email' => $role->value.'-refund-'.uniqid().'@qiw.test',
            'password' => bcrypt('password'),
            'role' => $role,
        ]);
    }
}
