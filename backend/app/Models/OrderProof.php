<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\URL;

#[Fillable(['order_id', 'uploaded_by', 'kind', 'path', 'mime', 'size', 'latitude', 'longitude'])]
class OrderProof extends Model
{
    protected function casts(): array
    {
        return [
            'size' => 'integer',
            'latitude' => 'float',
            'longitude' => 'float',
        ];
    }

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    /** @return BelongsTo<User, $this> */
    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }

    public function signedUrl(): string
    {
        return URL::temporarySignedRoute('orders.proofs.serve', now()->addMinutes(10), ['proof' => $this->id]);
    }
}
