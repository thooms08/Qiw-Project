<?php

use App\Models\Order;
use App\Models\Payment;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Tangani order lama bermetode Xendit yang belum dibayar tetapi memiliki dp_amount <= 0.
     * Order yang sudah dibayar, selesai, dibatalkan, ditolak, atau kedaluwarsa tidak disentuh.
     */
    public function up(): void
    {
        $minDp = (int) config('xendit.minimum_dp_amount', 10000);

        DB::transaction(function () use ($minDp): void {
            $brokenOrders = Order::where('payment_method', 'xendit')
                ->where('payment_status', 'pending')
                ->where('status', 'waiting_payment')
                ->where('dp_amount', '<=', 0)
                ->lockForUpdate()
                ->get();

            foreach ($brokenOrders as $order) {
                $recalculatedDp = $order->total > 0 ? (int) floor($order->total * 0.4) : 0;

                if ($recalculatedDp >= $minDp) {
                    $order->update([
                        'dp_amount' => $recalculatedDp,
                        'remaining_amount' => $order->total - $recalculatedDp,
                    ]);

                    // Kadaluarsakan invoice lama bernilai 0 agar continuePayment membuat invoice baru yang benar
                    Payment::where('order_id', $order->id)
                        ->where('status', 'pending')
                        ->where('amount', '<=', 0)
                        ->update(['status' => 'expired']);
                } else {
                    $order->update([
                        'status' => 'expired',
                        'cancel_reason_code' => 'invalid_dp_amount',
                    ]);
                }
            }
        });
    }

    public function down(): void
    {
        // Tidak membalikkan perbaikan data nominal
    }
};
