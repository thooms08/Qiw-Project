<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\PartnerBankAccount;
use App\Models\PartnerLedger;
use App\Models\UserNotification;
use App\Models\Withdrawal;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Tinjau dan pantau penarikan saldo Mitra.
 * Tandai rekening yang nama pemiliknya tidak cocok dengan KTP.
 */
class AdminWithdrawalController extends Controller
{
    /**
     * Daftar penarikan saldo dengan filter.
     */
    public function index(Request $request): JsonResponse
    {
        Gate::authorize('admin.withdrawals.view');

        $validated = $request->validate([
            'status' => ['nullable', 'in:submitted,processing,succeeded,failed,rejected,all'],
            'flagged' => ['nullable', 'in:0,1'],
            'per_page' => ['nullable', 'integer', 'between:1,50'],
        ]);

        $status = $validated['status'] ?? 'all';
        $perPage = (int) ($validated['per_page'] ?? 20);

        $query = Withdrawal::query()->with(['partner', 'bankAccount']);

        if ($status !== 'all') {
            $query->where('status', $status);
        }

        if (isset($validated['flagged'])) {
            $query->whereHas('bankAccount', fn($q) => $q->where('name_mismatch_flagged', (bool) $validated['flagged']));
        }

        $query->latest('id');

        $paginated = $query->paginate($perPage)->withQueryString();

        $counts = [
            'submitted' => Withdrawal::where('status', 'submitted')->count(),
            'processing' => Withdrawal::where('status', 'processing')->count(),
            'succeeded' => Withdrawal::where('status', 'succeeded')->count(),
            'failed' => Withdrawal::where('status', 'failed')->count(),
            'rejected' => Withdrawal::where('status', 'rejected')->count(),
            'flagged_accounts' => PartnerBankAccount::where('name_mismatch_flagged', true)->count(),
        ];

        return response()->json([
            'data' => collect($paginated->items())->map(fn(Withdrawal $w): array => $this->formatWithdrawal($w))->values(),
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
            ],
            'counts' => $counts,
        ]);
    }

    /**
     * Setujui pengajuan di sistem; transfer ke rekening dilakukan Admin secara manual.
     */
    public function approve(Request $request, int $id): JsonResponse
    {
        Gate::authorize('admin.withdrawals.manage');

        $result = DB::transaction(function () use ($request, $id): array {
            $withdrawal = Withdrawal::with('partner')->lockForUpdate()->findOrFail($id);

            if ($withdrawal->status !== 'submitted') {
                return ['error' => 'Pengajuan ini sudah ditinjau atau tidak lagi menunggu persetujuan.', 'code' => 409];
            }

            if (! $withdrawal->decryptAccountNumber()) {
                return ['error' => 'Nomor rekening tidak dapat dibaca. Minta Mitra memperbarui data rekening.', 'code' => 422];
            }

            $withdrawal->update([
                'status' => 'processing',
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(),
                'failure_reason' => null,
            ]);

            return ['withdrawal' => $withdrawal->fresh(['partner'])];
        });

        if (isset($result['error'])) {
            return response()->json(['message' => $result['error']], $result['code']);
        }

        /** @var Withdrawal $withdrawal */
        $withdrawal = $result['withdrawal'];
        $this->sendNotification(
            $withdrawal->partner_id,
            'withdrawal_processing',
            'Penarikan disetujui',
            "Pengajuan {$withdrawal->reference_id} disetujui Admin. Transfer akan diproses secara manual.",
            ['withdrawal_id' => $withdrawal->id, 'reference_id' => $withdrawal->reference_id, 'status' => $withdrawal->status],
        );

        return response()->json([
            'message' => 'Pengajuan disetujui di sistem. Silakan transfer secara manual melalui Xendit.',
            'status' => $withdrawal->status,
        ]);
    }

    /**
     * Catat transfer manual yang telah dilakukan Admin di penyedia pembayaran.
     */
    public function complete(Request $request, int $id): JsonResponse
    {
        Gate::authorize('admin.withdrawals.manage');

        $validated = $request->validate([
            'transaction_reference' => ['required', 'string', 'min:3', 'max:200'],
        ]);
        $admin = $request->user();

        $result = DB::transaction(function () use ($id, $validated): array {
            $withdrawal = Withdrawal::with('partner')->lockForUpdate()->findOrFail($id);

            if ($withdrawal->status !== 'processing') {
                return ['error' => 'Hanya penarikan yang telah disetujui dan masih diproses yang dapat ditandai selesai.', 'code' => 409];
            }

            $reference = trim($validated['transaction_reference']);
            $withdrawal->update([
                'status' => 'succeeded',
                'xendit_disbursement_id' => $reference,
                'processed_at' => now(),
                'failure_reason' => null,
            ]);

            PartnerLedger::addEntry(
                partnerId: $withdrawal->partner_id,
                orderId: null,
                type: 'withdrawal',
                amount: 0,
                description: "Penarikan berhasil ({$withdrawal->reference_id})",
                idempotencyKey: 'done_' . $withdrawal->idempotency_key,
            );

            return ['withdrawal' => $withdrawal->fresh(['partner'])];
        });

        if (isset($result['error'])) {
            return response()->json(['message' => $result['error']], $result['code']);
        }

        /** @var Withdrawal $withdrawal */
        $withdrawal = $result['withdrawal'];
        $this->sendNotification(
            $withdrawal->partner_id,
            'withdrawal_succeeded',
            'Penarikan berhasil',
            "Penarikan {$withdrawal->reference_id} telah ditransfer Admin ke rekening tujuan.",
            [
                'withdrawal_id' => $withdrawal->id,
                'reference_id' => $withdrawal->reference_id,
                'status' => $withdrawal->status,
            ],
        );

        return response()->json([
            'message' => 'Transfer manual berhasil dicatat.',
            'status' => $withdrawal->status,
        ]);
    }

    /**
     * Tolak pengajuan dan lepaskan saldo yang sebelumnya ditahan.
     */
    public function reject(Request $request, int $id): JsonResponse
    {
        Gate::authorize('admin.withdrawals.manage');

        $validated = $request->validate([
            'reason' => ['required', 'string', 'min:3', 'max:500'],
        ]);
        $admin = $request->user();

        $result = DB::transaction(function () use ($id, $admin, $validated): array {
            $withdrawal = Withdrawal::with('partner')->lockForUpdate()->findOrFail($id);

            if ($withdrawal->status !== 'submitted') {
                return ['error' => 'Pengajuan ini sudah ditinjau atau tidak lagi menunggu persetujuan.', 'code' => 409];
            }

            $reason = trim($validated['reason']);
            $withdrawal->update([
                'status' => 'rejected',
                'failure_reason' => $reason,
                'reviewed_by' => $admin->id,
                'reviewed_at' => now(),
                'processed_at' => now(),
            ]);

            PartnerLedger::addEntry(
                partnerId: $withdrawal->partner_id,
                orderId: null,
                type: 'withdrawal_reversal',
                amount: $withdrawal->amount,
                description: "Pembalikan penarikan ditolak Admin ({$withdrawal->reference_id})",
                idempotencyKey: 'reject_' . $withdrawal->idempotency_key,
            );

            return ['withdrawal' => $withdrawal->fresh(['partner']), 'reason' => $reason];
        });

        if (isset($result['error'])) {
            return response()->json(['message' => $result['error']], $result['code']);
        }

        /** @var Withdrawal $withdrawal */
        $withdrawal = $result['withdrawal'];
        $this->sendNotification(
            $withdrawal->partner_id,
            'withdrawal_rejected',
            'Penarikan ditolak',
            "Pengajuan {$withdrawal->reference_id} ditolak Admin. Alasan: {$result['reason']} Saldo telah dikembalikan.",
            ['withdrawal_id' => $withdrawal->id, 'reference_id' => $withdrawal->reference_id, 'status' => $withdrawal->status],
        );

        return response()->json([
            'message' => 'Pengajuan ditolak dan saldo Mitra telah dikembalikan.',
            'status' => $withdrawal->status,
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function formatWithdrawal(Withdrawal $withdrawal): array
    {
        return [
            'id' => $withdrawal->id,
            'reference_id' => $withdrawal->reference_id,
            'status' => $withdrawal->status,
            'amount' => $withdrawal->amount,
            'fee' => $withdrawal->fee,
            'net_amount' => $withdrawal->net_amount,
            'channel_code' => $withdrawal->channel_code,
            'account_number' => $withdrawal->decryptAccountNumber(),
            'account_number_last4' => $withdrawal->account_number_last4,
            'account_holder_name' => $withdrawal->account_holder_name,
            'partner_name' => $withdrawal->partner?->displayName(),
            'partner_id' => $withdrawal->partner_id,
            'name_mismatch_flagged' => (bool) $withdrawal->bankAccount?->name_mismatch_flagged,
            'failure_reason' => $withdrawal->failure_reason,
            'reviewed_at' => $withdrawal->reviewed_at?->toISOString(),
            'processed_at' => $withdrawal->processed_at?->toISOString(),
            'created_at' => $withdrawal->created_at?->toISOString(),
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function sendNotification(int $userId, string $type, string $title, string $message, array $data): void
    {
        try {
            UserNotification::sendTo($userId, $type, $title, $message, $data);
        } catch (Throwable $e) {
            Log::warning('Withdrawal notification could not be created', [
                'user_id' => $userId,
                'type' => $type,
                'error' => $e->getMessage(),
            ]);
        }
    }
}
