<?php

namespace App\Models;

use App\Events\UserNotificationCreated;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Log;

/**
 * Notifikasi dalam aplikasi untuk pengguna (Customer / Mitra).
 */
#[Fillable(['user_id', 'type', 'title', 'message', 'data', 'read_at'])]
class UserNotification extends Model
{
    protected function casts(): array
    {
        return [
            'data' => 'array',
            'read_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Buat notifikasi in-app dan kirim broadcast realtime secara aman.
     *
     * @param  array<string, mixed>|null  $data
     */
    public static function sendTo(
        int $userId,
        string $type,
        string $title,
        string $message,
        ?array $data = null,
    ): self {
        $notification = static::create([
            'user_id' => $userId,
            'type' => $type,
            'title' => $title,
            'message' => $message,
            'data' => $data,
        ]);

        try {
            broadcast(new UserNotificationCreated($notification));
        } catch (\Throwable $e) {
            Log::warning('UserNotificationCreated broadcast failed', ['error' => $e->getMessage()]);
        }

        return $notification;
    }
}
