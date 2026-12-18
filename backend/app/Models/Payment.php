<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'order_id',
    'xendit_invoice_id',
    'xendit_external_id',
    'idempotency_key',
    'amount',
    'status',
    'payment_channel',
    'payment_method_detail',
    'xendit_payment_id',
    'paid_at',
    'expires_at',
    'invoice_url',
    'webhook_data',
    'webhook_event_id',
])]
class Payment extends Model
{
    protected function casts(): array
    {
        return [
            'amount' => 'integer',
            'paid_at' => 'datetime',
            'expires_at' => 'datetime',
            'webhook_data' => 'array',
        ];
    }

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    public function isPaid(): bool
    {
        return $this->status === 'paid';
    }
}
