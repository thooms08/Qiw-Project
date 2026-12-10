<?php

namespace App\Jobs;

use App\Models\Order;
use App\Services\OrderStateService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

/** Selesaikan order secara otomatis (batas waktu foto Customer). */
class SettleOrderJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function __construct(public readonly int $orderId) {}

    public function handle(OrderStateService $stateService): void
    {
        $order = Order::find($this->orderId);

        if (! $order || $order->status !== 'in_progress') {
            return;
        }

        // Jika Mitra sudah konfirmasi tapi Customer belum upload foto
        if ($order->partner_confirmed && ! $order->customer_proofs_uploaded) {
            $order->update([
                'customer_proofs_uploaded' => true,  // anggap terpenuhi (otomatis)
                'flagged_for_review' => true,
            ]);
        }

        if ($order->isBothSidesConfirmed()) {
            try {
                $order = $stateService->transition($order, 'completed', null, 'auto_complete', 'Selesai otomatis karena batas waktu foto Customer terlampaui');
                $stateService->settle($order);
            } catch (\Throwable $e) {
                // Gagal silent: scheduler akan mencoba lagi
            }
        }
    }
}
