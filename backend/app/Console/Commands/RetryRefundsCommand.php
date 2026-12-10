<?php

namespace App\Console\Commands;

use App\Jobs\ProcessRefundJob;
use App\Models\Refund;
use Illuminate\Console\Command;

class RetryRefundsCommand extends Command
{
    protected $signature = 'orders:retry-refunds';

    protected $description = 'Coba ulang pengembalian dana yang masih pending';

    public function handle(): void
    {
        $refunds = Refund::whereIn('status', ['pending', 'failed'])
            ->where('updated_at', '<', now()->subMinutes(5))
            ->get();

        foreach ($refunds as $refund) {
            dispatch(new ProcessRefundJob($refund->order_id));
        }

        $this->info("Retry refunds: {$refunds->count()} refund diproses.");
    }
}
