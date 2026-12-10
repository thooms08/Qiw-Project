<?php

namespace App\Console\Commands;

use App\Jobs\ExpireOrderJob;
use App\Models\Order;
use Illuminate\Console\Command;

class ExpirePaymentsCommand extends Command
{
    protected $signature = 'orders:expire-payments';

    protected $description = 'Expire order yang batas waktu pembayaran DP sudah terlampaui';

    public function handle(): void
    {
        $orders = Order::where('status', 'waiting_payment')
            ->where('payment_deadline', '<', now())
            ->get();

        foreach ($orders as $order) {
            dispatch(new ExpireOrderJob($order->id));
        }

        $this->info("Expire payments: {$orders->count()} order diproses.");
    }
}
