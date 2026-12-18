<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

/**
 * Percakapan antara Customer dan Mitra.
 * UUID dipakai sebagai pengenal publik (tidak bisa ditebak).
 *
 * @property string $uuid
 * @property int $customer_id
 * @property int $partner_id
 */
#[Fillable([
    'uuid',
    'customer_id',
    'partner_id',
    'service_id',
    'last_message_preview',
    'last_message_type',
    'last_message_at',
    'customer_unread',
    'partner_unread',
])]
class Conversation extends Model
{
    protected function casts(): array
    {
        return [
            'last_message_at' => 'datetime',
            'customer_unread' => 'integer',
            'partner_unread' => 'integer',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (self $conversation): void {
            if (empty($conversation->uuid)) {
                $conversation->uuid = (string) Str::uuid();
            }
        });
    }

    /** @return BelongsTo<User, $this> */
    public function customer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'customer_id');
    }

    /** @return BelongsTo<User, $this> */
    public function partner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'partner_id');
    }

    /** @return BelongsTo<Service, $this> */
    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }

    /** @return HasMany<Message, $this> */
    public function messages(): HasMany
    {
        return $this->hasMany(Message::class);
    }

    /**
     * Apakah pengguna ini adalah peserta percakapan.
     */
    public function hasParticipant(User $user): bool
    {
        return $this->customer_id === $user->id || $this->partner_id === $user->id;
    }

    /**
     * Nama private channel Pusher untuk percakapan ini.
     */
    public function channelName(): string
    {
        return "private-conversation.{$this->uuid}";
    }

    /**
     * Nama private channel per-pengguna (untuk pembaruan badge & daftar percakapan).
     */
    public static function userChannelName(int $userId): string
    {
        return "private-user.{$userId}";
    }

    /**
     * Tambah hitungan belum dibaca untuk penerima (bukan pengirim).
     */
    public function incrementUnreadFor(int $senderId): void
    {
        if ($senderId === $this->customer_id) {
            $this->increment('partner_unread');
        } else {
            $this->increment('customer_unread');
        }
    }

    /**
     * Reset hitungan belum dibaca untuk pengguna yang membuka percakapan.
     */
    public function resetUnreadFor(int $userId): void
    {
        if ($userId === $this->customer_id) {
            $this->update(['customer_unread' => 0]);
        } else {
            $this->update(['partner_unread' => 0]);
        }
    }

    /**
     * Jumlah belum dibaca untuk pengguna tertentu.
     */
    public function unreadCountFor(int $userId): int
    {
        return $userId === $this->customer_id
            ? $this->customer_unread
            : $this->partner_unread;
    }
}
