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
 * Endpoint:
 *   GET /partner/ledger/summary          — ringkasan saldo + filter periode
 *   GET /partner/ledger/transactions     — semua entri (campuran masuk+keluar)
 *   GET /partner/ledger/in               — hanya Dana Masuk (amount > 0)
 *   GET /partner/ledger/out              — hanya Dana Keluar (amount < 0)
 *   GET /partner/ledger/transactions/{id} — detail satu entri dengan rincian perhitungan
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
            'withdrawal_reversal' => 'Pembalikan Penarikan',
            'cash_commission_owed' => 'Tagihan Komisi Tunai',
            // Tahap C
            'partner_compensation' => 'Kompensasi Customer Tidak Ada',
        ];
    }

    // -------------------------------------------------------------------------
    // Ringkasan
    // -------------------------------------------------------------------------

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

        // Total masuk dan keluar dalam periode terpilih
        $baseQuery = fn () => PartnerLedger::where('partner_id', $partnerId)
            ->when($from, fn ($q) => $q->where('created_at', '>=', $from))
            ->when($to, fn ($q) => $q->where('created_at', '<=', $to));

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

    // -------------------------------------------------------------------------
    // Daftar transaksi (semua / masuk / keluar)
    // -------------------------------------------------------------------------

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
            ->when($from, fn ($q) => $q->where('created_at', '>=', $from))
            ->when($to, fn ($q) => $q->where('created_at', '<=', $to))
            ->when($direction === 'in', fn ($q) => $q->where('amount', '>', 0))
            ->when($direction === 'out', fn ($q) => $q->where('amount', '<', 0))
            ->when(! empty($validated['q']), function ($q) use ($validated) {
                $search = trim((string) $validated['q']);
                $q->whereHas('order', fn ($oq) => $oq->where('code', 'like', "%{$search}%"));
            })
            ->orderByDesc('created_at')
            ->orderByDesc('id');

        $paginated = $query->paginate($perPage)->withQueryString();

        $labels = self::typeLabels();

        return response()->json([
            'data' => collect($paginated->items())->map(fn (PartnerLedger $e): array => [
                'id' => $e->id,
                'type' => $e->type,
                'type_label' => $labels[$e->type] ?? $e->type,
                'amount' => $e->amount,
                'description' => $e->description,
                'order_code' => $e->order?->code,
                'is_credit' => $e->amount > 0,
                'created_at' => $e->created_at?->toISOString(),
            ])->values(),
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
            ],
        ]);
    }

    // -------------------------------------------------------------------------
    // Detail satu entri
    // -------------------------------------------------------------------------

    public function show(Request $request, int $id): JsonResponse
    {
        $partner = $request->user();

        $entry = PartnerLedger::where('partner_id', $partner->id)
            ->with('order:id,code,service_title,payment_method,total,dp_amount,remaining_amount,commission_rate,commission_amount,partner_net_amount,status')
            ->findOrFail($id);

        $labels = self::typeLabels();

        // Saldo sebelum entri ini (entri lebih lama dari ini milik partner yang sama)
        $balanceBefore = (int) PartnerLedger::where('partner_id', $partner->id)
            ->where(function ($q) use ($entry) {
                $q->where('created_at', '<', $entry->created_at)
                    ->orWhere(function ($q2) use ($entry) {
                        $q2->where('created_at', $entry->created_at)->where('id', '<', $entry->id);
                    });
            })
            ->sum('amount');

        $balanceAfter = $balanceBefore + $entry->amount;

        // Rincian penarikan (bila ada)
        $withdrawalDetail = null;
        if (in_array($entry->type, ['withdrawal_hold', 'withdrawal_reversal'], true) && $entry->order_id === null) {
            // Coba cocokkan ke withdrawal berdasarkan idempotency prefix atau amount+waktu
            $wd = Withdrawal::where('partner_id', $partner->id)
                ->where('amount', abs($entry->amount))
                ->whereDate('created_at', $entry->created_at->toDateString())
                ->first();
            if ($wd) {
                $withdrawalDetail = [
                    'reference_id' => $wd->reference_id,
                    'channel_code' => $wd->channel_code,
                    'account_number_last4' => $wd->account_number_last4,
                    'account_holder_name' => $wd->account_holder_name,
                    'status' => $wd->status,
                    'failure_reason' => $wd->failure_reason,
                    'processed_at' => $wd->processed_at?->toISOString(),
                ];
            }
        }

        return response()->json([
            'entry' => [
                'id' => $entry->id,
                'type' => $entry->type,
                'type_label' => $labels[$entry->type] ?? $entry->type,
                'amount' => $entry->amount,
                'is_credit' => $entry->amount > 0,
                'description' => $entry->description,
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

    // -------------------------------------------------------------------------
    // Helper: resolusi periode
    // -------------------------------------------------------------------------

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
