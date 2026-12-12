<?php

namespace Database\Seeders;

use App\Models\PartnerBankAccount;
use App\Models\PartnerLedger;
use App\Models\User;
use App\Models\Withdrawal;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

/**
 * Data dummy untuk fitur saldo dan penarikan Mitra.
 * Tidak bergantung pada OrderSeeder — saldo diisi lewat entri ledger mandiri.
 * Idempoten: pakai firstOrCreate / try-catch pada addEntry.
 */
class WithdrawalSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        $slamet = User::where('email', 'slamet@qiw.test')->first();
        $bambang = User::where('email', 'bambang@qiw.test')->first();
        $dewi = User::where('email', 'dewi@qiw.test')->first();

        if (! $slamet) {
            $this->command?->warn('WithdrawalSeeder: mitra slamet tidak ditemukan. Pastikan PartnerSeeder sudah dijalankan.');

            return;
        }

        // --- Rekening tersimpan ---

        $this->upsertAccount($slamet->id, 'BCA', 'bank', '1234567890', '7890', 'Slamet Riyadi', false);
        $this->upsertAccount($slamet->id, 'OVO', 'ewallet', '08123456789', '6789', 'Slamet Riyadi', false);

        PartnerBankAccount::where('user_id', $slamet->id)->update(['is_default' => false]);
        PartnerBankAccount::where('user_id', $slamet->id)->where('channel_code', 'BCA')->update(['is_default' => true]);

        if ($bambang) {
            $this->upsertAccount($bambang->id, 'MANDIRI', 'bank', '0987654321', '4321', 'Bambang Kurniawan', true);
        }

        // --- Saldo Mitra via ledger (order_id = null — tidak terikat pesanan dummy) ---

        // Slamet: saldo 450.000 (di atas minimum 50.000)
        $this->addLedger($slamet->id, 'dp_net_credit', 300000, 'DP bersih order (data uji)', 'seed_slamet_earn_1');
        $this->addLedger($slamet->id, 'dp_net_credit', 150000, 'DP bersih order (data uji)', 'seed_slamet_earn_2');
        // Riwayat penarikan yang sudah diselesaikan (hold + reversal = net 0, penarikan succeed tercatat terpisah)
        $this->addLedger($slamet->id, 'withdrawal_hold', -200000, 'Penarikan Rp 200.000 (ditahan)', 'seed_slamet_hold_1');
        $this->addLedger($slamet->id, 'withdrawal_reversal', 200000, 'Pembalikan penarikan gagal', 'seed_slamet_rev_1');
        // Saldo akhir Slamet: 450.000

        // Bambang: saldo 20.000 (di bawah minimum Rp 50.000)
        if ($bambang) {
            $this->addLedger($bambang->id, 'dp_net_credit', 20000, 'DP bersih order (data uji)', 'seed_bambang_earn_1');
        }

        // Dewi: saldo 150.000 tetapi ada tagihan komisi tunai 80.000 → can_withdraw=false
        if ($dewi) {
            $this->addLedger($dewi->id, 'dp_net_credit', 150000, 'DP bersih order (data uji)', 'seed_dewi_earn_1');
            $this->addLedger($dewi->id, 'cash_commission', -80000, 'Komisi tunai belum dilunasi (data uji)', 'seed_dewi_cash_1');
        }

        // --- Riwayat penarikan Slamet ---

        $bcaAccount = PartnerBankAccount::where('user_id', $slamet->id)->where('channel_code', 'BCA')->first();

        $this->upsertWithdrawal(
            $slamet->id, $bcaAccount?->id, 'QIW-WD-SEED-001', 'BCA', 'bank', '7890', 'Slamet Riyadi',
            200000, 'succeeded', 'DUMMY-DISB-001'
        );
        $this->upsertWithdrawal(
            $slamet->id, $bcaAccount?->id, 'QIW-WD-SEED-002', 'BCA', 'bank', '7890', 'Slamet Riyadi',
            100000, 'failed', 'DUMMY-DISB-002', 'Nomor rekening tidak valid.'
        );

        $this->command?->info('WithdrawalSeeder: rekening dan entri saldo dummy dibuat.');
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
            // Sudah ada (re-seed idempoten)
        }
    }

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
