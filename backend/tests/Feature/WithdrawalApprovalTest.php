<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\PartnerBankAccount;
use App\Models\PartnerLedger;
use App\Models\User;
use App\Models\Withdrawal;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class WithdrawalApprovalTest extends TestCase
{
    use RefreshDatabase;

    public function test_partner_submission_holds_balance_and_waits_for_admin_without_calling_xendit(): void
    {
        [$partner, $account] = $this->createPartnerWithBalance();
        $admin = $this->createUser(Role::Admin);
        Http::fake();

        Sanctum::actingAs($partner);
        $response = $this->postJson('/api/partner/withdrawals', [
            'bank_account_id' => $account->id,
            'amount' => 60000,
            'password' => 'password',
        ]);

        $response->assertCreated()
            ->assertJsonPath('status', 'submitted')
            ->assertJsonPath('message', 'Pengajuan penarikan berhasil dikirim dan menunggu persetujuan Admin.');

        $withdrawal = Withdrawal::firstOrFail();
        $this->assertSame(40000, PartnerLedger::balanceOf($partner->id));
        $this->assertDatabaseHas('partner_ledger', [
            'partner_id' => $partner->id,
            'type' => 'withdrawal_hold',
            'amount' => -60000,
        ]);
        $this->assertDatabaseHas('user_notifications', [
            'user_id' => $admin->id,
            'type' => 'withdrawal_submitted',
        ]);
        $this->assertSame('submitted', $withdrawal->status);
        Http::assertNothingSent();
    }

    public function test_admin_approval_only_changes_system_status_and_notifies_partner(): void
    {
        [$partner, $account, $withdrawal] = $this->submitWithdrawal();
        $admin = $this->createUser(Role::Admin);
        Http::fake();

        Sanctum::actingAs($admin);
        $this->postJson("/api/admin/withdrawals/{$withdrawal->id}/approve")
            ->assertOk()
            ->assertJsonPath('status', 'processing')
            ->assertJsonPath('message', 'Pengajuan disetujui di sistem. Silakan transfer secara manual melalui Xendit.');

        $withdrawal->refresh();
        $this->assertSame('processing', $withdrawal->status);
        $this->assertSame($admin->id, $withdrawal->reviewed_by);
        $this->assertNotNull($withdrawal->reviewed_at);
        $this->assertNull($withdrawal->processed_at);
        $this->assertDatabaseHas('user_notifications', [
            'user_id' => $partner->id,
            'type' => 'withdrawal_processing',
        ]);
        $this->assertSame(40000, PartnerLedger::balanceOf($partner->id));

        Sanctum::actingAs($partner);
        $holdEntry = PartnerLedger::where('partner_id', $partner->id)
            ->where('type', 'withdrawal_hold')
            ->firstOrFail();
        $this->getJson('/api/partner/ledger/out')
            ->assertOk()
            ->assertJsonPath('data.0.type_label', 'Penarikan Sedang Diproses')
            ->assertJsonPath('data.0.display_type', 'withdrawal')
            ->assertJsonPath('data.0.withdrawal_status', 'processing');
        $this->getJson("/api/partner/ledger/transactions/{$holdEntry->id}")
            ->assertOk()
            ->assertJsonPath('entry.type_label', 'Penarikan Sedang Diproses')
            ->assertJsonPath('entry.withdrawal.status', 'processing');

        $this->assertDatabaseHas('partner_ledger', [
            'id' => $holdEntry->id,
            'type' => 'withdrawal_hold',
            'amount' => -60000,
        ]);
        Http::assertNothingSent();
    }

    public function test_admin_can_record_a_manual_transfer_with_reference(): void
    {
        [$partner, , $withdrawal] = $this->submitWithdrawal();
        $admin = $this->createUser(Role::Admin);
        Http::fake();
        Sanctum::actingAs($admin);

        $this->postJson("/api/admin/withdrawals/{$withdrawal->id}/approve")
            ->assertOk()
            ->assertJsonPath('status', 'processing');

        $this->postJson("/api/admin/withdrawals/{$withdrawal->id}/complete", [
            'transaction_reference' => 'XENDIT-MANUAL-123',
        ])->assertOk()
            ->assertJsonPath('status', 'succeeded');

        $withdrawal->refresh();
        $this->assertSame('succeeded', $withdrawal->status);
        $this->assertSame('XENDIT-MANUAL-123', $withdrawal->xendit_disbursement_id);
        $this->assertNotNull($withdrawal->processed_at);
        $this->assertSame(40000, PartnerLedger::balanceOf($partner->id));
        $this->assertDatabaseHas('partner_ledger', [
            'partner_id' => $partner->id,
            'type' => 'withdrawal',
            'amount' => 0,
            'idempotency_key' => 'done_'.$withdrawal->idempotency_key,
        ]);
        $this->assertDatabaseHas('user_notifications', [
            'user_id' => $partner->id,
            'type' => 'withdrawal_succeeded',
        ]);

        Sanctum::actingAs($partner);
        $this->getJson('/api/partner/ledger/out')
            ->assertOk()
            ->assertJsonPath('data.0.type_label', 'Penarikan Berhasil')
            ->assertJsonPath('data.0.withdrawal_status', 'succeeded');
        Http::assertNothingSent();
    }

    public function test_admin_withdrawal_list_includes_full_account_number_and_holder_name(): void
    {
        [, , $withdrawal] = $this->submitWithdrawal();
        $admin = $this->createUser(Role::Admin);
        Sanctum::actingAs($admin);

        $this->getJson('/api/admin/withdrawals')
            ->assertOk()
            ->assertJsonPath('data.0.id', $withdrawal->id)
            ->assertJsonPath('data.0.account_number', '1234567890')
            ->assertJsonPath('data.0.account_holder_name', 'Mitra Uji');
    }

    public function test_disbursement_webhook_rejects_requests_when_callback_token_is_unconfigured(): void
    {
        [$partner, , $withdrawal] = $this->submitWithdrawal();
        config(['xendit.callback_token' => '']);

        $this->postJson('/api/xendit/webhook/disbursement', [
            'external_id' => $withdrawal->reference_id,
            'status' => 'FAILED',
        ])->assertUnauthorized();

        $this->assertSame('submitted', $withdrawal->fresh()->status);
        $this->assertSame(40000, PartnerLedger::balanceOf($partner->id));
        $this->assertDatabaseMissing('partner_ledger', [
            'partner_id' => $partner->id,
            'type' => 'withdrawal_reversal',
        ]);
    }

    public function test_admin_rejection_returns_held_balance_and_notifies_partner(): void
    {
        [$partner, , $withdrawal] = $this->submitWithdrawal();
        $admin = $this->createUser(Role::Admin);
        Http::fake();

        Sanctum::actingAs($admin);
        $this->postJson("/api/admin/withdrawals/{$withdrawal->id}/reject", [
            'reason' => 'Nama rekening tidak cocok.',
        ])->assertOk()
            ->assertJsonPath('status', 'rejected');

        $withdrawal->refresh();
        $this->assertSame('rejected', $withdrawal->status);
        $this->assertSame($admin->id, $withdrawal->reviewed_by);
        $this->assertSame(100000, PartnerLedger::balanceOf($partner->id));
        $this->assertDatabaseHas('partner_ledger', [
            'partner_id' => $partner->id,
            'type' => 'withdrawal_reversal',
            'amount' => 60000,
        ]);
        $this->assertDatabaseHas('user_notifications', [
            'user_id' => $partner->id,
            'type' => 'withdrawal_rejected',
        ]);
        Http::assertNothingSent();
    }

    /**
     * @return array{User, PartnerBankAccount}
     */
    private function createPartnerWithBalance(): array
    {
        $partner = $this->createUser(Role::Partner);
        $account = PartnerBankAccount::create([
            'user_id' => $partner->id,
            'channel_code' => 'BCA',
            'channel_category' => 'bank',
            'account_number_encrypted' => PartnerBankAccount::encryptAccountNumber('1234567890'),
            'account_number_last4' => '7890',
            'account_holder_name' => 'Mitra Uji',
            'is_default' => true,
        ]);
        PartnerLedger::addEntry(
            partnerId: $partner->id,
            orderId: null,
            type: 'commission',
            amount: 100000,
            description: 'Saldo tersedia untuk pengujian.',
            idempotencyKey: 'withdrawal-test-balance-'.$partner->id,
        );

        return [$partner, $account];
    }

    /**
     * @return array{User, PartnerBankAccount, Withdrawal}
     */
    private function submitWithdrawal(): array
    {
        [$partner, $account] = $this->createPartnerWithBalance();
        $this->createUser(Role::Admin);
        Sanctum::actingAs($partner);

        $this->postJson('/api/partner/withdrawals', [
            'bank_account_id' => $account->id,
            'amount' => 60000,
            'password' => 'password',
        ])->assertCreated();

        return [$partner, $account, Withdrawal::firstOrFail()];
    }

    private function createUser(Role $role): User
    {
        return User::create([
            'name' => ucfirst($role->value).' Uji',
            'email' => $role->value.'-'.uniqid().'@qiw.test',
            'password' => bcrypt('password'),
            'role' => $role,
        ]);
    }
}
