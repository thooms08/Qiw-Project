<?php

namespace App\Http\Controllers\Admin;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Models\AdditionalProof;
use App\Models\Order;
use App\Models\PartnerRegistration;
use App\Models\Refund;
use App\Models\User;
use App\Models\Withdrawal;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Schema;

/**
 * Ringkasan dashboard panel Admin.
 */
class AdminDashboardController extends Controller
{
    public function index(): JsonResponse
    {
        Gate::authorize('admin.access');

        $hasSuspendedColumn = Schema::hasColumn('users', 'is_suspended');

        $activeCustomersQuery = User::where('role', Role::Customer);
        $activePartnersQuery = User::where('role', Role::Partner)
            ->whereHas('profile', fn ($q) => $q->whereIn('verification_status', ['verified', 'approved']));

        if ($hasSuspendedColumn) {
            $activeCustomersQuery->where('is_suspended', false);
            $activePartnersQuery->where('is_suspended', false);
        }

        $pendingRegistrations = PartnerRegistration::where('status', 'pending')->count();
        $pendingProofs = AdditionalProof::where('review_status', 'pending')->count();
        $activeCustomers = $activeCustomersQuery->count();
        $activePartners = $activePartnersQuery->count();

        $activeOrders = Order::whereIn('status', [
            'waiting_payment',
            'waiting_confirmation',
            'on_the_way',
            'partner_arrived',
            'waiting_duration_approval',
            'in_progress',
        ])->count();

        $completedOrders = Order::where('status', 'completed')->count();
        $pendingManualRefunds = Refund::where('status', 'manual')->count();
        $pendingWithdrawals = Withdrawal::where('status', 'submitted')->count();
        $totalCommission = (int) Order::where('status', 'completed')->sum('commission_amount');

        return response()->json([
            'summary' => [
                'pending_registrations_count' => $pendingRegistrations,
                'pending_proofs_count' => $pendingProofs,
                'active_customers_count' => $activeCustomers,
                'active_partners_count' => $activePartners,
                'active_orders_count' => $activeOrders,
                'completed_orders_count' => $completedOrders,
                'pending_manual_refunds_count' => $pendingManualRefunds,
                'pending_withdrawals_count' => $pendingWithdrawals,
                'total_commission_amount' => $totalCommission,
            ],
        ]);
    }
}
