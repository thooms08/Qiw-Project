<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'order_id',
    'partner_id',
    'customer_id',
    'extra_duration',
    'extra_amount',
    'proposed_total',
    'proposed_remaining_amount',
    'status',
    'expires_at',
    'responded_at',
])]
class OrderDurationChangeRequest extends Model
{
    protected function casts(): array
    {
        return [
            'extra_duration' => 'integer',
            'extra_amount' => 'integer',
            'proposed_total' => 'integer',
            'proposed_remaining_amount' => 'integer',
            'expires_at' => 'datetime',
            'responded_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }
}
