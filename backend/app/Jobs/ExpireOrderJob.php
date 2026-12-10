<?php

namespace App\Jobs;

use App\Events\OrderStatusChanged;
use App\Models\Order;
use App\Models\OrderStatusHistory;
use App\Models\Refund;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** Expire order yang melewati batas waktu pembayaran atau respons Mitra. */
class ExpireOrderJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function __construct(public readonly int $orderId) {}

    public function handle(): void
    {
        DB::transaction(function () {
            $order = Order::where('id', $this->orderId)->lockForUpdate()->first();

            if (! $order) {
                return;
            }

            if (! in_array($order->status, ['waiting_payment', 'waiting_confirmation'], true)) {
                return;
            }

            // Jangan expire sebelum tenggat waktu terlewati (termasuk saat QUEUE_CONNECTION=sync)
            if ($order->status === 'waiting_payment' && $order->payment_deadline && $order->payment_deadline->isFuture()) {
                return;
            }

            if ($order->status === 'waiting_confirmation' && $order->partner_response_deadline && $order->partner_response_deadline->isFuture()) {
                return;
            }

            $order->update(['status' => 'expired']);

            OrderStatusHistory::create([
                'order_id' => $order->id,
                'from_status' => $order->getOriginal('status'),
                'to_status' => 'expired',
                'changed_by' => null,
                'reason_code' => 'timeout',
            ]);

            // Proses refund jika DP sudah dibayar
            if ($order->needsRefund()) {
                $refund = Refund::firstOrCreate(
                    ['order_id' => $order->id],
                    [
                        'payment_id' => $order->payments()->where('status', 'paid')->value('id'),
                        'idempotency_key' => 'refund_'.$order->code.'_'.Str::random(8),
                        'amount' => $order->dp_amount,
                        'reason' => 'ORDER_EXPIRED',
                        'status' => 'pending',
                    ]
                );

                if ($refund->wasRecentlyCreated) {
                    dispatch(new ProcessRefundJob($order->id));
                }
            }

            broadcast(new OrderStatusChanged($order->fresh()));
        });
    }
}
