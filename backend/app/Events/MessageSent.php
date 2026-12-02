<?php

namespace App\Events;

use App\Models\Message;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\URL;

/**
 * Broadcast ke private channel percakapan saat ada pesan baru.
 * Data sengaja ringkas (<10KB) — foto tidak dikirim lewat Pusher,
 * hanya URL signed sementara.
 */
class MessageSent implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(public readonly Message $message) {}

    public function broadcastOn(): array
    {
        return [
            new PrivateChannel('conversation.'.$this->message->conversation->uuid),
        ];
    }

    public function broadcastAs(): string
    {
        return 'MessageSent';
    }

    public function broadcastWith(): array
    {
        $sender = $this->message->sender;

        return [
            'id' => $this->message->id,
            'conversation_id' => $this->message->conversation_id,
            'sender_id' => $this->message->sender_id,
            'sender_name' => $sender?->name,
            'sender_photo' => $sender?->profile?->photo_url,
            'type' => $this->message->type,
            'body' => $this->message->body,
            // URL signed sementara — bukan path storage langsung
            'image_url' => $this->message->image_path
                ? URL::temporarySignedRoute('chat.image', now()->addMinutes(10), ['message' => $this->message->id])
                : null,
            'read_at' => $this->message->read_at?->toISOString(),
            'created_at' => $this->message->created_at->toISOString(),
        ];
    }
}
