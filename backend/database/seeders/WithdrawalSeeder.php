<?php

namespace Database\Seeders;

use App\Models\PartnerBankAccount;
use App\Models\PartnerLedger;
use App\Models\User;
use App\Models\Withdrawal;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

/**
 * Data dummy untuk menguji fitur penarikan saldo Mitra:
 * - Rekening tersimpan untuk beberapa Mitra
 * - Mitra dengan saldo di atas batas minimum
 * - Mitra dengan saldo di bawah batas minimum
 * - Riwayat penarikan (berhasil, gagal, diproses)
 * Tidak memanggil Xendit sungguhan.
 */
class WithdrawalSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        // Ambil beberapa Mitra dari seeder
        $slamet = User::where('email', 'slamet@qiw.test')->first();
        $bambang = User::where('email', 'bambang@qiw.test')->first();
        $dewi = User::where('email', 'dewi@qiw.test')->first();

        if (! $slamet) {
            $this->command?->warn('WithdrawalSeeder: mitra slamet tidak ditemukan.');

            return;
        }

        // --- Rekening tersimpan ---

        // Slamet: satu rekening BCA (default) + satu OVO
        $this->upsertAccount($slamet->id, 'BCA', 'bank', '1234567890', '7890', 'Slamet Riyadi', false);
        $this->upsertAccount($slamet->id, 'OVO', 'ewallet', '08123456789', '6789', 'Slamet Riyadi', false);

        // Set BCA sebagai default Slamet
        PartnerBankAccount::where('user_id', $slamet->id)->update(['is_default' => false]);
        PartnerBankAccount::where('user_id', $slamet->id)->where('channel_code', 'BCA')->update(['is_default' => true]);

        // Bambang: satu rekening Mandiri
        if ($bambang) {
            $this->upsertAccount($bambang->id, 'MANDIRI', 'bank', '0987654321', '4321', 'Bambang Kurniawan', true);
        }

        // --- Saldo Mitra via ledger ---

        // Slamet: saldo di atas minimum (200.000)
        $this->addLedger($slamet->id, 'commission', 300000, 'Komisi pesanan QIW-SEED-07', 'seed_wd_slamet_1');
        $this->addLedger($slamet->id, 'commission', 150000, 'Komisi pesanan QIW-SEED-08', 'seed_wd_slamet_2');
        // Kurangi karena ada riwayat penarikan berhasil
        $this->addLedger($slamet->id, 'withdrawal_hold', -200000, 'Penarikan (ditahan) - dummy', 'seed_wd_slamet_hold_1');
        $this->addLedger($slamet->id, 'withdrawal_reversal', 200000, 'Pembalikan penarikan gagal', 'seed_wd_slamet_rev_1');

        // Bambang: saldo di bawah minimum (20.000 < 50.000)
        if ($bambang) {
            $this->addLedger($bambang->id, 'commission', 20000, 'Komisi pesanan dummy', 'seed_wd_bambang_1');
        }

        // Dewi: saldo di atas minimum (120.000) + tagihan komisi tunai (negatif)
        if ($dewi) {
            $this->addLedger($dewi->id, 'commission', 150000, 'Komisi pesanan dummy', 'seed_wd_dewi_1');
            $this->addLedger($dewi->id, 'cash_commission_owed', -80000, 'Tagihan komisi tunai', 'seed_wd_dewi_cash_1');
        }

        // --- Riwayat penarikan Slamet ---

        $bcaAccount = PartnerBankAccount::where('user_id', $slamet->id)->where('channel_code', 'BCA')->first();

        // Penarikan berhasil (lama)
        $this->upsertWithdrawal($slamet->id, $bcaAccount?->id, 'QIW-WD-SEED-001', 'BCA', 'bank', '7890', 'Slamet Riyadi',
            200000, 'succeeded', 'DUMMY-DISB-001');

        // Penarikan gagal
        $this->upsertWithdrawal($slamet->id, $bcaAccount?->id, 'QIW-WD-SEED-002', 'BCA', 'bank', '7890', 'Slamet Riyadi',
            100000, 'failed', 'DUMMY-DISB-002', 'Nomor rekening tidak valid.');

        $this->command?->info('WithdrawalSeeder: rekening dan riwayat penarikan dummy dibuat.');
    }

    private function upsertAccount(
        int $userId,
        string $channelCode,
        string $channelCategory,
        string $accountNumber,
        string $last4,
        string $holderName,
        bool $isDefault,
    ): void {
        PartnerBankAccount::firstOrCreate(
            ['user_id' => $userId, 'channel_code' => $channelCode],
            [
                'channel_category' => $channelCategory,
                'account_number_encrypted' => PartnerBankAccount::encryptAccountNumber($accountNumber),
                'account_number_last4' => $last4,
                'account_holder_name' => $holderName,
                'name_mismatch_flagged' => false,
                'is_default' => $isDefault,
            ],
        );
    }

    private function addLedger(int $partnerId, string $type, int $amount, string $description, string $key): void
    {
        try {
            PartnerLedger::addEntry($partnerId, null, $type, $amount, $description, $key);
        } catch (\Throwable) {
            // Sudah ada (re-seed)
        }
    }

    /** @param string|null $xenditId */
    private function upsertWithdrawal(
        int $partnerId,
        ?int $bankAccountId,
        string $referenceId,
        string $channelCode,
        string $channelCategory,
        string $last4,
        string $holderName,
        int $amount,
        string $status,
        string $xenditId,
        ?string $failureReason = null,
    ): void {
        Withdrawal::firstOrCreate(
            ['reference_id' => $referenceId],
            [
                'partner_id' => $partnerId,
                'bank_account_id' => $bankAccountId,
                'channel_code' => $channelCode,
                'channel_category' => $channelCategory,
                'account_number_last4' => $last4,
                'account_holder_name' => $holderName,
                'amount' => $amount,
                'fee' => 0,
                'net_amount' => $amount,
                'status' => $status,
                'failure_reason' => $failureReason,
                'xendit_disbursement_id' => $xenditId,
                'xendit_idempotency_key' => 'xwd_seed_'.strtolower($referenceId),
                'idempotency_key' => 'wd_seed_'.strtolower($referenceId),
                'processed_at' => $status === 'succeeded' ? now()->subDays(2) : null,
            ],
        );
    }
}
