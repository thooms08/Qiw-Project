<?php

namespace App\Jobs;

use App\Services\OrderDurationChangeService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

class ExpireOrderDurationChangeRequestJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    public function __construct(public readonly int $requestId) {}

    public function handle(OrderDurationChangeService $durationChangeService): void
    {
        $durationChangeService->expireIfDue($this->requestId);
    }
}
