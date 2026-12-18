<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Pesan dalam percakapan.
 * image_path menyimpan jalur relatif di storage privat (bukan URL publik).
 *
 * @property string $type text|image
 * @property string|null $body
 * @property string|null $image_path
 */
#[Fillable([
    'conversation_id',
    'sender_id',
    'type',
    'body',
    'image_path',
    'read_at',
])]
class Message extends Model
{
    protected function casts(): array
    {
        return [
            'read_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Conversation, $this> */
    public function conversation(): BelongsTo
    {
        return $this->belongsTo(Conversation::class);
    }

    /** @return BelongsTo<User, $this> */
    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sender_id');
    }

    public function isRead(): bool
    {
        return $this->read_at !== null;
    }

    public function isImage(): bool
    {
        return $this->type === 'image';
    }

    /**
     * Pratinjau teks untuk last_message_preview di tabel conversations.
     */
    public function previewText(): string
    {
        return $this->type === 'image' ? 'Foto' : mb_substr((string) $this->body, 0, 100);
    }
}
