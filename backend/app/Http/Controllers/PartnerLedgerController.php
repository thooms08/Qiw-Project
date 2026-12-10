<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\PartnerLedger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Saldo dan mutasi Mitra. */
class PartnerLedgerController extends Controller
{
    public function summary(Request $request): JsonResponse
    {
        $partner = $request->user();

        $balance = PartnerLedger::balanceOf($partner->id);

        $cashCommissionOwed = (int) abs(
            PartnerLedger::where('partner_id', $partner->id)
                ->where('type', 'cash_commission')
                ->sum('amount')
        );

        $totalEarned = (int) PartnerLedger::where('partner_id', $partner->id)
            ->where('type', 'dp_net_credit')
            ->sum('amount');

        $thisMonth = (int) PartnerLedger::where('partner_id', $partner->id)
            ->whereYear('created_at', now()->year)
            ->whereMonth('created_at', now()->month)
            ->where('amount', '>', 0)
            ->sum('amount');

        $completedOrders = Order::where('partner_id', $partner->id)
            ->where('status', 'completed')
            ->count();

        return response()->json([
            'balance' => $balance,
            'cash_commission_owed' => $cashCommissionOwed,
            'total_earned' => $totalEarned,
            'this_month_earned' => $thisMonth,
            'completed_orders' => $completedOrders,
            'withdrawal_available' => false, // fitur pencairan belum tersedia
        ]);
    }

    public function transactions(Request $request): JsonResponse
    {
        $partner = $request->user();

        $entries = PartnerLedger::where('partner_id', $partner->id)
            ->with('order:id,code,service_title')
            ->orderByDesc('created_at')
            ->paginate(15);

        return response()->json([
            'data' => $entries->map(fn ($e) => [
                'id' => $e->id,
                'type' => $e->type,
                'amount' => $e->amount,
                'description' => $e->description,
                'order_code' => $e->order?->code,
                'created_at' => $e->created_at->toISOString(),
            ]),
            'meta' => [
                'current_page' => $entries->currentPage(),
                'last_page' => $entries->lastPage(),
                'total' => $entries->total(),
            ],
        ]);
    }
}
