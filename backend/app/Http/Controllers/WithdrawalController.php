<?php

namespace App\Http\Controllers;

use App\Models\AppSetting;
use App\Models\PartnerBankAccount;
use App\Models\PartnerLedger;
use App\Models\Withdrawal;
use App\Services\XenditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

/**
 * Penarikan saldo Mitra ke rekening bank / e-wallet via Xendit Disbursement.
 *
 * Alur:
 * 1. Mitra ajukan penarikan → entri debit "hold" di ledger
 * 2. Backend kirim ke Xendit Disbursement API
 * 3. Webhook (atau pengecekan status) konfirmasi → update status
 * 4. Bila gagal → entri kredit pembalik di ledger
 */
class WithdrawalController extends Controller
{
    /**
     * Ringkasan saldo dan status penarikan aktif.
     * Dipakai untuk menentukan apakah tombol Tarik Saldo aktif.
     */
    public function summary(Request $request): JsonResponse
    {
        $partner = $request->user();
        $balance = PartnerLedger::balanceOf($partner->id);
        $minAmount = AppSetting::getInt('withdrawal_minimum_amount', 50000);

        // Tagihan komisi tunai belum lunas (saldo negatif akibat tagihan ini)
        $cashCommissionOwed = (int) PartnerLedger::where('partner_id', $partner->id)
            ->where('type', 'cash_commission_owed')
            ->sum('amount'); // nilai negatif
        $cashCommissionOwed = abs(min(0, $cashCommissionOwed));

        $withdrawable = max(0, $balance);
        $pendingWithdrawal = Withdrawal::where('partner_id', $partner->id)
            ->whereIn('status', ['submitted', 'processing'])
            ->first();

        return response()->json([
            'balance' => $balance,
            'withdrawable_balance' => $withdrawable,
            'minimum_withdrawal' => $minAmount,
            'can_withdraw' => $withdrawable >= $minAmount && ! $pendingWithdrawal && $cashCommissionOwed === 0,
            'withdrawal_blocked_reason' => $this->blockedReason($balance, $withdrawable, $minAmount, $cashCommissionOwed, $pendingWithdrawal),
            'pending_withdrawal' => $pendingWithdrawal ? [
                'reference_id' => $pendingWithdrawal->reference_id,
                'amount' => $pendingWithdrawal->amount,
                'status' => $pendingWithdrawal->status,
                'channel_code' => $pendingWithdrawal->channel_code,
                'account_number_masked' => '****'.$pendingWithdrawal->account_number_last4,
                'created_at' => $pendingWithdrawal->created_at->toISOString(),
            ] : null,
        ]);
    }

    /**
     * Daftar riwayat penarikan.
     */
    public function index(Request $request): JsonResponse
    {
        $withdrawals = Withdrawal::where('partner_id', $request->user()->id)
            ->orderByDesc('id')
            ->paginate(20);

        return response()->json([
            'data' => $withdrawals->items(),
            'meta' => [
                'current_page' => $withdrawals->currentPage(),
                'last_page' => $withdrawals->lastPage(),
                'total' => $withdrawals->total(),
            ],
        ]);
    }

    /**
     * Ajukan penarikan saldo.
     */
    public function store(Request $request, XenditService $xendit): JsonResponse
    {
        // Rate limit: maks 3 ajuan penarikan per jam
        if (RateLimiter::tooManyAttempts('withdrawal:'.$request->user()->id, 3)) {
            return response()->json(['message' => 'Terlalu banyak percobaan penarikan. Tunggu sebentar.'], 429);
        }

        $validated = $request->validate([
            'bank_account_id' => ['required', 'integer'],
            'amount' => ['required', 'integer', 'min:1'],
            'password' => ['required', 'string'],
        ]);

        // Konfirmasi password
        if (! Hash::check($validated['password'], $request->user()->password)) {
            return response()->json(['message' => 'Password salah. Konfirmasi dengan password akun kamu.'], 422);
        }

        $partner = $request->user();
        $minAmount = AppSetting::getInt('withdrawal_minimum_amount', 50000);

        if ($validated['amount'] < $minAmount) {
            return response()->json([
                'message' => 'Nominal penarikan minimal '.number_format($minAmount, 0, ',', '.').' Rupiah.',
                'minimum_withdrawal' => $minAmount,
            ], 422);
        }

        // Blokir bila ada tagihan komisi tunai
        $cashCommissionOwed = abs(min(0, (int) PartnerLedger::where('partner_id', $partner->id)
            ->where('type', 'cash_commission_owed')->sum('amount')));
        if ($cashCommissionOwed > 0) {
            return response()->json([
                'message' => 'Ada tagihan komisi tunai sebesar Rp '.number_format($cashCommissionOwed, 0, ',', '.').'. Saldo tidak dapat ditarik sampai tagihan dilunasi.',
            ], 422);
        }

        // Rekening harus milik Mitra ini
        $account = PartnerBankAccount::where('user_id', $partner->id)
            ->findOrFail($validated['bank_account_id']);

        RateLimiter::hit('withdrawal:'.$partner->id, 3600);

        return DB::transaction(function () use ($partner, $account, $validated, $minAmount, $xendit) {
            // Kunci baris agar tidak ada race condition dengan penarikan lain
            $currentBalance = (int) PartnerLedger::where('partner_id', $partner->id)
                ->lockForUpdate()
                ->sum('amount');

            if ($currentBalance < $minAmount) {
                return response()->json([
                    'message' => 'Saldo tidak cukup. Saldo tersedia: Rp '.number_format($currentBalance, 0, ',', '.'),
                ], 422);
            }

            if ($validated['amount'] > $currentBalance) {
                return response()->json([
                    'message' => 'Nominal melebihi saldo tersedia (Rp '.number_format($currentBalance, 0, ',', '.').')',
                ], 422);
            }

            // Pastikan tidak ada penarikan aktif lain (idempoten terhadap klik ganda)
            $existing = Withdrawal::where('partner_id', $partner->id)
                ->whereIn('status', ['submitted', 'processing'])
                ->first();
            if ($existing) {
                return response()->json([
                    'message' => 'Masih ada penarikan yang sedang diproses. Tunggu hingga selesai.',
                    'pending_reference_id' => $existing->reference_id,
                ], 422);
            }

            $idempotencyKey = 'wd_'.$partner->id.'_'.Str::random(16);
            $xenditKey = 'xwd_'.$partner->id.'_'.Str::random(16);

            // Tahan saldo: entri debit di ledger
            PartnerLedger::addEntry(
                partnerId: $partner->id,
                orderId: null,
                type: 'withdrawal_hold',
                amount: -$validated['amount'],
                description: 'Penarikan saldo (ditahan)',
                idempotencyKey: 'hold_'.$idempotencyKey,
            );

            $withdrawal = Withdrawal::create([
                'partner_id' => $partner->id,
                'bank_account_id' => $account->id,
                'channel_code' => $account->channel_code,
                'channel_category' => $account->channel_category,
                'account_number_last4' => $account->account_number_last4,
                'account_holder_name' => $account->account_holder_name,
                'amount' => $validated['amount'],
                'fee' => 0,
                'net_amount' => $validated['amount'],
                'status' => 'submitted',
                'xendit_idempotency_key' => $xenditKey,
                'idempotency_key' => $idempotencyKey,
            ]);

            // Kirim ke Xendit Disbursement API
            try {
                $accountNumber = $account->decryptAccountNumber();
                $result = $xendit->createDisbursement([
                    'external_id' => $withdrawal->reference_id,
                    'amount' => $validated['amount'],
                    'bank_code' => $account->channel_code,
                    'account_holder_name' => $account->account_holder_name,
                    'account_number' => $accountNumber,
                    'description' => "Penarikan saldo QIW - {$partner->displayName()} - {$withdrawal->reference_id}",
                    'idempotency_key' => $xenditKey,
                ]);

                $withdrawal->update([
                    'status' => 'processing',
                    'xendit_disbursement_id' => $result['id'] ?? null,
                    'xendit_response' => $result,
                    'processed_at' => now(),
                ]);
            } catch (\RuntimeException $e) {
                // Penarikan gagal — kembalikan saldo ke ledger
                PartnerLedger::addEntry(
                    partnerId: $partner->id,
                    orderId: null,
                    type: 'withdrawal_reversal',
                    amount: $validated['amount'],
                    description: 'Pembalikan penarikan (gagal: '.$e->getMessage().')',
                    idempotencyKey: 'rev_'.$idempotencyKey,
                );

                $withdrawal->update([
                    'status' => 'failed',
                    'failure_reason' => $this->safeFailureMessage($e->getMessage()),
                ]);

                return response()->json([
                    'message' => 'Penarikan gagal: '.$this->safeFailureMessage($e->getMessage()),
                    'reference_id' => $withdrawal->reference_id,
                ], 502);
            }

            return response()->json([
                'message' => 'Penarikan diajukan dan sedang diproses.',
                'reference_id' => $withdrawal->reference_id,
                'status' => $withdrawal->status,
                'amount' => $withdrawal->amount,
            ], 201);
        });
    }

    /**
     * Webhook Xendit untuk status disbursement.
     * Verifikasi token sama dengan webhook invoice.
     */
    public function webhook(Request $request): JsonResponse
    {
        $token = $request->header('X-CALLBACK-TOKEN');
        if (! hash_equals((string) config('xendit.callback_token', ''), (string) $token)) {
            return response()->json(['message' => 'Unauthorized.'], 401);
        }

        $payload = $request->all();
        $externalId = $payload['external_id'] ?? null;

        if (! $externalId) {
            return response()->json(['received' => true]);
        }

        $withdrawal = Withdrawal::where('reference_id', $externalId)->first();
        if (! $withdrawal) {
            return response()->json(['received' => true]);
        }

        // Idempoten: skip bila status sudah final
        if (in_array($withdrawal->status, ['succeeded', 'failed'], true)) {
            return response()->json(['received' => true]);
        }

        $xenditStatus = strtoupper($payload['status'] ?? '');

        DB::transaction(function () use ($withdrawal, $xenditStatus, $payload) {
            if ($xenditStatus === 'COMPLETED') {
                $withdrawal->update([
                    'status' => 'succeeded',
                    'xendit_response' => $payload,
                    'processed_at' => now(),
                ]);

                // Lepas hold dari ledger: ganti withdrawal_hold menjadi withdrawal final
                PartnerLedger::addEntry(
                    partnerId: $withdrawal->partner_id,
                    orderId: null,
                    type: 'withdrawal',
                    amount: 0, // sudah dipotong saat hold, entri ini hanya penanda
                    description: "Penarikan berhasil ({$withdrawal->reference_id})",
                    idempotencyKey: 'done_'.$withdrawal->idempotency_key,
                );
            } elseif (in_array($xenditStatus, ['FAILED', 'CANCELLED'], true)) {
                $reason = $payload['failure_code'] ?? ($payload['failure_reason'] ?? 'FAILED');

                $withdrawal->update([
                    'status' => 'failed',
                    'failure_reason' => $this->safeFailureMessage($reason),
                    'xendit_response' => $payload,
                ]);

                // Kembalikan saldo yang ditahan
                PartnerLedger::addEntry(
                    partnerId: $withdrawal->partner_id,
                    orderId: null,
                    type: 'withdrawal_reversal',
                    amount: $withdrawal->amount,
                    description: "Pembalikan penarikan gagal ({$withdrawal->reference_id})",
                    idempotencyKey: 'whrev_'.$withdrawal->idempotency_key,
                );
            }
        });

        return response()->json(['received' => true]);
    }

    /**
     * Alasan blokir penarikan — ditampilkan ke Mitra.
     */
    private function blockedReason(
        int $balance,
        int $withdrawable,
        int $minAmount,
        int $cashCommissionOwed,
        ?Withdrawal $pending,
    ): ?string {
        if ($pending) {
            return "Ada penarikan yang sedang diproses ({$pending->reference_id}). Tunggu hingga selesai.";
        }
        if ($cashCommissionOwed > 0) {
            return 'Ada tagihan komisi tunai sebesar Rp '.number_format($cashCommissionOwed, 0, ',', '.').'. Saldo tidak dapat ditarik sampai tagihan dilunasi.';
        }
        if ($withdrawable < $minAmount) {
            return 'Minimal penarikan Rp '.number_format($minAmount, 0, ',', '.').'. Saldo yang dapat ditarik Rp '.number_format(max(0, $balance), 0, ',', '.').'.';
        }

        return null;
    }

    /** Pesan error yang aman ditampilkan ke pengguna (tanpa detail teknis). */
    private function safeFailureMessage(string $raw): string
    {
        $map = [
            'INVALID_DESTINATION' => 'Nomor rekening tidak valid.',
            'INSUFFICIENT_BALANCE' => 'Saldo Xendit tidak cukup. Hubungi admin.',
            'TEMPORARY_TRANSFER_ERROR' => 'Gangguan sementara. Coba ajukan lagi.',
            'REJECTED_BY_BANK' => 'Ditolak bank. Pastikan nomor rekening benar.',
            'INCORRECT_ACCOUNT_HOLDER_NAME' => 'Nama pemilik rekening tidak cocok dengan data bank.',
        ];

        foreach ($map as $key => $msg) {
            if (str_contains(strtoupper($raw), $key)) {
                return $msg;
            }
        }

        return 'Penarikan tidak dapat diproses saat ini. Coba lagi nanti.';
    }
}
