<?php

namespace App\Events;

use App\Models\Order;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/** Notifies both order participants when new proof photos are uploaded. */
class OrderProofUploaded implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(
        public readonly Order $order,
        public readonly int $customerProofsCount,
    ) {}

    public function broadcastOn(): array
    {
        return [
            new PrivateChannel('user.'.$this->order->customer_id),
            new PrivateChannel('user.'.$this->order->partner_id),
        ];
    }

    public function broadcastAs(): string
    {
        return 'OrderProofUploaded';
    }

    public function broadcastWith(): array
    {
        return [
            'order_code' => $this->order->code,
            'kind' => 'customer_work',
            'customer_proofs_count' => $this->customerProofsCount,
            'customer_proofs_uploaded' => $this->customerProofsCount >= 3,
        ];
    }
}
