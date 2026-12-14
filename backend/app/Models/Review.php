<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable(['service_id', 'user_id', 'order_id', 'rating', 'comment', 'photos', 'edited_at'])]
class Review extends Model
{
    use SoftDeletes;

    protected function casts(): array
    {
        return [
            'rating' => 'integer',
            'photos' => 'array',
            'edited_at' => 'datetime',
        ];
    }

    /**
     * Urutan tampil: ulasan berfoto lebih dulu, lalu terbaru.
     */
    public function scopePhotoFirst(Builder $query): Builder
    {
        return $query
            ->orderByRaw('CASE WHEN photos IS NULL THEN 1 ELSE 0 END')
            ->orderByDesc('created_at')
            ->orderByDesc('id');
    }

    /** @return BelongsTo<Service, $this> */
    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    /** @return HasOne<ReviewReply, $this> */
    public function reply(): HasOne
    {
        return $this->hasOne(ReviewReply::class)->withoutTrashed();
    }

    /**
     * Bentuk data ulasan untuk API detail layanan (publik).
     *
     * @return array<string, mixed>
     */
    public function toPublicArray(): array
    {
        return [
            'id' => $this->id,
            'author' => $this->user?->display_name ?? $this->user?->name ?? 'Pelanggan QIW',
            'rating' => $this->rating,
            'comment' => $this->comment,
            'photos' => is_array($this->photos) ? array_values($this->photos) : [],
            'date' => $this->created_at->translatedFormat('d M Y'),
        ];
    }
}
