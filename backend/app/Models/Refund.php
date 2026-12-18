<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'order_id',
    'payment_id',
    'idempotency_key',
    'amount',
    'reason',
    'status',
    'xendit_refund_id',
    'xendit_reference_id',
    'failure_reason',
    'xendit_response',
    'processed_at',
    'admin_reference',
    'admin_note',
    'marked_done_by',
    'marked_done_at',
    'rejection_reason',
    'reviewed_by',
    'reviewed_at',
])]
class Refund extends Model
{
    protected function casts(): array
    {
        return [
            'amount' => 'integer',
            'processed_at' => 'datetime',
            'marked_done_at' => 'datetime',
            'reviewed_at' => 'datetime',
            'xendit_response' => 'array',
        ];
    }

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    /** @return BelongsTo<Payment, $this> */
    public function payment(): BelongsTo
    {
        return $this->belongsTo(Payment::class);
    }

    /** @return BelongsTo<User, $this> */
    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function isSucceeded(): bool
    {
        return $this->status === 'succeeded';
    }

    public function isManual(): bool
    {
        return $this->status === 'manual';
    }
}
