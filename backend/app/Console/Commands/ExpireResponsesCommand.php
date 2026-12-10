<?php

namespace App\Console\Commands;

use App\Jobs\ExpireOrderJob;
use App\Models\Order;
use Illuminate\Console\Command;

class ExpireResponsesCommand extends Command
{
    protected $signature = 'orders:expire-responses';

    protected $description = 'Expire order yang Mitra tidak merespons tepat waktu';

    public function handle(): void
    {
        $orders = Order::where('status', 'waiting_confirmation')
            ->where('partner_response_deadline', '<', now())
            ->get();

        foreach ($orders as $order) {
            dispatch(new ExpireOrderJob($order->id));
        }

        $this->info("Expire responses: {$orders->count()} order diproses.");
    }
}
