<?php

namespace App\Console\Commands;

use App\Jobs\SettleOrderJob;
use App\Models\Order;
use Illuminate\Console\Command;

class AutoCompleteOrdersCommand extends Command
{
    protected $signature = 'orders:auto-complete';

    protected $description = 'Selesaikan otomatis order yang batas waktu foto Customer terlampaui';

    public function handle(): void
    {
        // Mitra sudah konfirmasi tapi Customer belum upload foto & batas waktu lewat
        $orders = Order::where('status', 'in_progress')
            ->where('partner_confirmed', true)
            ->where('customer_proofs_uploaded', false)
            ->where('customer_proof_deadline', '<', now())
            ->get();

        foreach ($orders as $order) {
            dispatch(new SettleOrderJob($order->id));
        }

        $this->info("Auto-complete: {$orders->count()} order diproses.");
    }
}
