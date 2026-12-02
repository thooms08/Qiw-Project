<?php

namespace App\Events;

use App\Models\Conversation;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/**
 * Broadcast ke private channel per-pengguna saat daftar percakapan berubah
 * (pesan baru masuk, badge belum-dibaca berubah).
 * Dikirim ke KEDUA peserta agar daftar percakapan & badge keduanya ikut update.
 */
class ConversationUpdated implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(
        public readonly Conversation $conversation,
        public readonly int $recipientId,
    ) {}

    public function broadcastOn(): array
    {
        return [
            new PrivateChannel('user.'.$this->recipientId),
        ];
    }

    public function broadcastAs(): string
    {
        return 'ConversationUpdated';
    }

    public function broadcastWith(): array
    {
        return [
            'uuid' => $this->conversation->uuid,
            'last_message_preview' => $this->conversation->last_message_preview,
            'last_message_type' => $this->conversation->last_message_type,
            'last_message_at' => $this->conversation->last_message_at?->toISOString(),
            'unread_count' => $this->conversation->unreadCountFor($this->recipientId),
        ];
    }
}
