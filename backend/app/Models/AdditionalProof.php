<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Bukti dan sertifikasi tambahan Mitra.
 *
 * @property string $kind proof_photo|proof_video|certificate
 * @property string $review_status pending|approved|rejected
 */
#[Fillable([
    'user_id',
    'kind',
    'path',
    'title',
    'mime',
    'size',
    'duration_seconds',
    'review_status',
    'reviewed_by',
    'reviewed_at',
    'rejection_reason',
])]
class AdditionalProof extends Model
{
    protected function casts(): array
    {
        return [
            'size' => 'integer',
            'duration_seconds' => 'integer',
            'reviewed_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<User, $this> */
    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function isPending(): bool
    {
        return $this->review_status === 'pending';
    }

    public function isApproved(): bool
    {
        return $this->review_status === 'approved';
    }

    public function isDeletable(): bool
    {
        return in_array($this->review_status, ['pending', 'rejected'], true);
    }
}
