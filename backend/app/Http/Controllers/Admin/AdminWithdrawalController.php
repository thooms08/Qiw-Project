<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\PartnerBankAccount;
use App\Models\Withdrawal;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

/**
 * Pantau penarikan saldo Mitra (hanya-baca).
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
            'status' => ['nullable', 'in:submitted,processing,succeeded,failed,all'],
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
            $query->whereHas('bankAccount', fn ($q) => $q->where('name_mismatch_flagged', (bool) $validated['flagged']));
        }

        $query->latest('id');

        $paginated = $query->paginate($perPage)->withQueryString();

        $counts = [
            'submitted' => Withdrawal::where('status', 'submitted')->count(),
            'processing' => Withdrawal::where('status', 'processing')->count(),
            'succeeded' => Withdrawal::where('status', 'succeeded')->count(),
            'failed' => Withdrawal::where('status', 'failed')->count(),
            'flagged_accounts' => PartnerBankAccount::where('name_mismatch_flagged', true)->count(),
        ];

        return response()->json([
            'data' => collect($paginated->items())->map(fn (Withdrawal $w): array => $this->formatWithdrawal($w))->values(),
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
            'account_number_last4' => $withdrawal->account_number_last4,
            'account_holder_name' => $withdrawal->account_holder_name,
            'partner_name' => $withdrawal->partner?->displayName(),
            'partner_id' => $withdrawal->partner_id,
            'name_mismatch_flagged' => (bool) $withdrawal->bankAccount?->name_mismatch_flagged,
            'failure_reason' => $withdrawal->failure_reason,
            'processed_at' => $withdrawal->processed_at?->toISOString(),
            'created_at' => $withdrawal->created_at?->toISOString(),
        ];
    }
}
