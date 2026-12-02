<?php

namespace App\Http\Resources;

use App\Models\Message;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\URL;

/**
 * Transformer pesan untuk ruang chat.
 * Gambar diekspos sebagai URL endpoint terautentikasi, bukan path storage.
 *
 * @property Message $resource
 */
class MessageResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $sender = $this->sender;
        $senderProfile = $sender?->profile;

        return [
            'id' => $this->id,
            'conversation_id' => $this->conversation_id,
            'sender_id' => $this->sender_id,
            'sender_name' => $sender?->name,
            'sender_photo' => $senderProfile?->photo_url,
            'sender_role' => $sender?->role?->value,
            'type' => $this->type,
            'body' => $this->body,
            'image_url' => $this->image_path
                ? URL::temporarySignedRoute(
                    'chat.image',
                    now()->addMinutes(10),
                    ['message' => $this->id]
                )
                : null,
            'read_at' => $this->read_at?->toISOString(),
            'created_at' => $this->created_at->toISOString(),
        ];
    }
}
