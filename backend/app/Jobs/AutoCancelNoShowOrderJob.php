<?php

namespace App\Jobs;

use App\Models\Order;
use App\Models\Refund;
use App\Services\OrderStateService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * Batalkan otomatis order yang dalam status partner_arrived tetapi
 * tidak ada tindakan (klaim Mitra maupun konfirmasi Customer) setelah
 * batas waktu tambahan habis.
 *
 * Pembatalan ini: tanpa kompensasi, DP dikembalikan penuh.
 */
class AutoCancelNoShowOrderJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    public function __construct(public readonly int $orderId) {}

    public function handle(OrderStateService $stateService): void
    {
        $order = Order::find($this->orderId);

        if (! $order) {
            return;
        }

        // Hanya proses bila masih di partner_arrived dan klaim belum diajukan
        if ($order->status !== 'partner_arrived') {
            return;
        }

        if ($order->customer_absent_claimed_at !== null) {
            // Klaim sudah diajukan — job ini tidak perlu melakukan apa-apa
            return;
        }

        if ($order->customer_at_location) {
            return;
        }

        // Pastikan batas waktu auto-cancel benar-benar sudah lewat
        if ($order->waiting_timeout_at && $order->waiting_timeout_at->isFuture()) {
            Log::info('AutoCancelNoShowOrderJob: waiting_timeout_at masih di masa depan', ['order_id' => $this->orderId]);

            return;
        }

        DB::transaction(function () use ($order, $stateService) {
            $locked = Order::lockForUpdate()->find($order->id);

            if (! $locked || $locked->status !== 'partner_arrived' || $locked->customer_absent_claimed_at !== null || $locked->customer_at_location) {
                return;
            }

            $locked->update(['no_show_auto_cancelled_at' => now()]);

            $stateService->transition(
                $locked,
                'cancelled',
                null,
                'no_show_auto_cancelled',
                'Dibatalkan otomatis — tidak ada tindakan setelah waktu tunggu habis.',
            );

            // Kembalikan DP penuh (bila xendit)
            if ($locked->needsRefund()) {
                $payment = $locked->payments()->where('status', 'paid')->latest()->first();
                if ($payment) {
                    Refund::firstOrCreate(
                        ['order_id' => $locked->id],
                        [
                            'payment_id' => $payment->id,
                            'idempotency_key' => 'refund_no_show_'.$locked->code,
                            'amount' => $locked->dp_amount,
                            'reason' => 'AUTO_CANCEL_NO_SHOW',
                            'status' => 'pending',
                        ]
                    );
                    dispatch(new ProcessRefundJob($locked->id));
                }
            }
        });

        Log::info('AutoCancelNoShowOrderJob: order dibatalkan otomatis', ['order_id' => $this->orderId]);
    }
}
