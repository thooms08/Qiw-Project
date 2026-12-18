<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\PartnerLedger;
use App\Models\Withdrawal;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Saldo dan mutasi Mitra.
 */
class PartnerLedgerController extends Controller
{
    /**
     * Label ramah per tipe entri ledger.
     *
     * @return array<string,string>
     */
    private static function typeLabels(): array
    {
        return [
            'dp_net_credit' => 'Pemasukan DP Order',
            'cash_commission' => 'Komisi Tunai (kewajiban)',
            'commission' => 'Komisi Pesanan',
            'withdrawal_hold' => 'Penarikan (Ditahan)',
            'withdrawal' => 'Penarikan Saldo',
            'withdrawal_reversal' => 'Pembalikan Penarikan',
            'cash_commission_owed' => 'Tagihan Komisi Tunai',
            'partner_compensation' => 'Kompensasi Customer Tidak Ada',
        ];
    }

    // Ringkasan

    public function summary(Request $request): JsonResponse
    {
        $partner = $request->user();
        $partnerId = $partner->id;

        $validated = $request->validate([
            'period' => ['nullable', 'in:today,7days,30days,month,custom'],
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date', 'after_or_equal:date_from'],
        ]);

        [$from, $to] = $this->resolvePeriod($validated);

        $balance = PartnerLedger::balanceOf($partnerId);
        $baseQuery = fn() => PartnerLedger::where('partner_id', $partnerId)
            ->when($from, fn($q) => $q->where('created_at', '>=', $from))
            ->when($to, fn($q) => $q->where('created_at', '<=', $to));

        $totalIn = (int) $baseQuery()->where('amount', '>', 0)->sum('amount');
        $totalOut = (int) abs($baseQuery()->where('amount', '<', 0)->sum('amount'));

        $cashCommissionOwed = (int) abs(
            PartnerLedger::where('partner_id', $partnerId)
                ->where('type', 'cash_commission')
                ->sum('amount')
        );

        $completedOrders = Order::where('partner_id', $partnerId)
            ->where('status', 'completed')
            ->count();

        return response()->json([
            'balance' => $balance,
            'total_in' => $totalIn,
            'total_out' => $totalOut,
            'total_earned' => (int) PartnerLedger::where('partner_id', $partnerId)
                ->where('type', 'dp_net_credit')
                ->sum('amount'),
            'this_month_earned' => (int) PartnerLedger::where('partner_id', $partnerId)
                ->whereYear('created_at', now()->year)
                ->whereMonth('created_at', now()->month)
                ->where('amount', '>', 0)
                ->sum('amount'),
            'cash_commission_owed' => $cashCommissionOwed,
            'completed_orders' => $completedOrders,
            'period' => [
                'label' => $this->periodLabel($validated['period'] ?? null),
                'from' => $from?->toDateString(),
                'to' => $to?->toDateString(),
            ],
        ]);
    }

    // Daftar transaksi (semua / masuk / keluar)

    public function transactions(Request $request): JsonResponse
    {
        return $this->listEntries($request, direction: 'all');
    }

    public function transactionsIn(Request $request): JsonResponse
    {
        return $this->listEntries($request, direction: 'in');
    }

    public function transactionsOut(Request $request): JsonResponse
    {
        return $this->listEntries($request, direction: 'out');
    }

    private function listEntries(Request $request, string $direction): JsonResponse
    {
        $partner = $request->user();

        $validated = $request->validate([
            'period' => ['nullable', 'in:today,7days,30days,month,custom'],
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date', 'after_or_equal:date_from'],
            'q' => ['nullable', 'string', 'max:30'],  // cari kode order
            'per_page' => ['nullable', 'integer', 'between:5,50'],
        ]);

        [$from, $to] = $this->resolvePeriod($validated);
        $perPage = (int) ($validated['per_page'] ?? 20);

        $query = PartnerLedger::where('partner_id', $partner->id)
            ->with('order:id,code,service_title,payment_method,total,dp_amount,commission_rate,commission_amount')
            ->when($from, fn($q) => $q->where('created_at', '>=', $from))
            ->when($to, fn($q) => $q->where('created_at', '<=', $to))
            ->when($direction === 'in', fn($q) => $q->where('amount', '>', 0))
            ->when($direction === 'out', fn($q) => $q->where('amount', '<', 0))
            ->when(! empty($validated['q']), function ($q) use ($validated) {
                $search = trim((string) $validated['q']);
                $q->whereHas('order', fn($oq) => $oq->where('code', 'like', "%{$search}%"));
            })
            ->orderByDesc('created_at')
            ->orderByDesc('id');

        $paginated = $query->paginate($perPage)->withQueryString();

        $labels = self::typeLabels();
        $entries = collect($paginated->items());
        $withdrawalKeys = $entries
            ->map(fn(PartnerLedger $entry): ?string => $this->withdrawalIdempotencyKey($entry))
            ->filter()
            ->unique()
            ->values();
        $withdrawalsByKey = $withdrawalKeys->isEmpty()
            ? collect()
            : Withdrawal::where('partner_id', $partner->id)
                ->whereIn('idempotency_key', $withdrawalKeys)
                ->get(['idempotency_key', 'reference_id', 'status', 'failure_reason', 'processed_at'])
                ->keyBy('idempotency_key');

        return response()->json([
            'data' => $entries->map(function (PartnerLedger $entry) use ($labels, $withdrawalsByKey): array {
                $withdrawalKey = $this->withdrawalIdempotencyKey($entry);
                $withdrawal = $withdrawalKey ? $withdrawalsByKey->get($withdrawalKey) : null;
                $presentation = $this->ledgerPresentation($entry, $withdrawal, $labels);

                return [
                    'id' => $entry->id,
                    'type' => $entry->type,
                    'display_type' => $presentation['display_type'],
                    'type_label' => $presentation['type_label'],
                    'amount' => $entry->amount,
                    'description' => $presentation['description'],
                    'order_code' => $entry->order?->code,
                    'is_credit' => $entry->amount > 0,
                    'created_at' => $entry->created_at?->toISOString(),
                    'withdrawal_status' => $withdrawal?->status,
                    'withdrawal_reference_id' => $withdrawal?->reference_id,
                ];
            })->values(),
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
            ],
        ]);
    }

    // Detail satu entri

    public function show(Request $request, int $id): JsonResponse
    {
        $partner = $request->user();

        $entry = PartnerLedger::where('partner_id', $partner->id)
            ->with('order:id,code,service_title,payment_method,total,dp_amount,remaining_amount,commission_rate,commission_amount,partner_net_amount,status')
            ->findOrFail($id);

        $labels = self::typeLabels();
        $balanceBefore = (int) PartnerLedger::where('partner_id', $partner->id)
            ->where(function ($q) use ($entry) {
                $q->where('created_at', '<', $entry->created_at)
                    ->orWhere(function ($q2) use ($entry) {
                        $q2->where('created_at', $entry->created_at)->where('id', '<', $entry->id);
                    });
            })
            ->sum('amount');

        $balanceAfter = $balanceBefore + $entry->amount;
        $withdrawalKey = $this->withdrawalIdempotencyKey($entry);
        $withdrawal = $withdrawalKey
            ? Withdrawal::where('partner_id', $partner->id)
                ->where('idempotency_key', $withdrawalKey)
                ->first()
            : null;
        $presentation = $this->ledgerPresentation($entry, $withdrawal, $labels);
        $withdrawalDetail = $withdrawal ? [
            'reference_id' => $withdrawal->reference_id,
            'channel_code' => $withdrawal->channel_code,
            'account_number_last4' => $withdrawal->account_number_last4,
            'account_holder_name' => $withdrawal->account_holder_name,
            'status' => $withdrawal->status,
            'failure_reason' => $withdrawal->failure_reason,
            'processed_at' => $withdrawal->processed_at?->toISOString(),
        ] : null;

        return response()->json([
            'entry' => [
                'id' => $entry->id,
                'type' => $entry->type,
                'display_type' => $presentation['display_type'],
                'type_label' => $presentation['type_label'],
                'amount' => $entry->amount,
                'is_credit' => $entry->amount > 0,
                'description' => $presentation['description'],
                'created_at' => $entry->created_at?->toISOString(),
                'balance_before' => $balanceBefore,
                'balance_after' => $balanceAfter,
                'order' => $entry->order ? [
                    'code' => $entry->order->code,
                    'service_title' => $entry->order->service_title,
                    'payment_method' => $entry->order->payment_method,
                    'total' => $entry->order->total,
                    'dp_amount' => $entry->order->dp_amount,
                    'remaining_amount' => $entry->order->remaining_amount,
                    'commission_rate' => $entry->order->commission_rate,
                    'commission_amount' => $entry->order->commission_amount,
                    'partner_net' => $entry->order->partner_net_amount,
                    'status' => $entry->order->status,
                ] : null,
                'withdrawal' => $withdrawalDetail,
            ],
        ]);
    }

    // Helper: resolusi periode

    private function withdrawalIdempotencyKey(PartnerLedger $entry): ?string
    {
        $key = (string) $entry->idempotency_key;
        $prefix = match ($entry->type) {
            'withdrawal_hold' => 'hold_',
            'withdrawal' => 'done_',
            'withdrawal_reversal' => str_starts_with($key, 'reject_')
                ? 'reject_'
                : (str_starts_with($key, 'whrev_') ? 'whrev_' : null),
            default => null,
        };

        if ($prefix === null || ! str_starts_with($key, $prefix)) {
            return null;
        }

        return substr($key, strlen($prefix));
    }

    private function ledgerPresentation(PartnerLedger $entry, ?Withdrawal $withdrawal, array $labels): array
    {
        $display = [
            'display_type' => $entry->type,
            'type_label' => $labels[$entry->type] ?? $entry->type,
            'description' => $entry->description,
        ];

        if (! $withdrawal || ! in_array($entry->type, ['withdrawal_hold', 'withdrawal'], true)) {
            return $display;
        }

        return match ($withdrawal->status) {
            'processing' => [
                'display_type' => 'withdrawal',
                'type_label' => 'Penarikan Sedang Diproses',
                'description' => 'Penarikan disetujui Admin dan sedang diproses.',
            ],
            'succeeded' => [
                'display_type' => 'withdrawal',
                'type_label' => 'Penarikan Berhasil',
                'description' => 'Dana penarikan berhasil ditransfer ke rekening.',
            ],
            'failed' => [
                'display_type' => 'withdrawal',
                'type_label' => 'Penarikan Gagal',
                'description' => 'Penarikan gagal dan saldo telah dikembalikan.',
            ],
            'rejected' => [
                'display_type' => 'withdrawal',
                'type_label' => 'Penarikan Ditolak',
                'description' => 'Penarikan ditolak dan saldo telah dikembalikan.',
            ],
            default => $display,
        };
    }

    /**
     * @param  array<string,mixed>  $validated
     * @return array{0: Carbon|null, 1: Carbon|null}
     */
    private function resolvePeriod(array $validated): array
    {
        $period = $validated['period'] ?? null;

        if ($period === 'today') {
            return [now()->startOfDay(), now()->endOfDay()];
        }
        if ($period === '7days') {
            return [now()->subDays(7)->startOfDay(), now()->endOfDay()];
        }
        if ($period === '30days') {
            return [now()->subDays(30)->startOfDay(), now()->endOfDay()];
        }
        if ($period === 'month') {
            return [now()->startOfMonth(), now()->endOfMonth()];
        }
        if ($period === 'custom') {
            $from = ! empty($validated['date_from']) ? Carbon::parse($validated['date_from'])->startOfDay() : null;
            $to = ! empty($validated['date_to']) ? Carbon::parse($validated['date_to'])->endOfDay() : null;

            return [$from, $to];
        }

        return [null, null];
    }

    private function periodLabel(?string $period): string
    {
        if ($period === 'today') {
            return 'Hari ini';
        }
        if ($period === '7days') {
            return '7 hari terakhir';
        }
        if ($period === '30days') {
            return '30 hari terakhir';
        }
        if ($period === 'month') {
            return 'Bulan ini';
        }
        if ($period === 'custom') {
            return 'Rentang kustom';
        }

        return 'Semua waktu';
    }
}
