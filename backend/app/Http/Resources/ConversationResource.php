<?php

namespace App\Http\Resources;

use App\Models\Conversation;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Transformer percakapan untuk daftar percakapan.
 * Field "other" = data lawan bicara relatif pengguna yang login.
 *
 * @property Conversation $resource
 */
class ConversationResource extends JsonResource
{
    /**
     * @param  User|null  $viewer  pengguna yang melihat (dari auth), bukan dari resource.
     */
    public function toArray(Request $request): array
    {
        $viewer = $request->user();
        $isCustomerSide = $this->customer_id === $viewer?->id;

        // Lawan bicara: kalau viewer customer, lawan = partner, dan sebaliknya
        $other = $isCustomerSide ? $this->partner : $this->customer;
        $otherProfile = $other?->profile;

        return [
            'uuid' => $this->uuid,
            'service' => $this->service ? [
                'slug' => $this->service->slug,
                'title' => $this->service->title,
            ] : null,
            'other' => [
                'id' => $other?->id,
                'name' => $other?->name,
                'photo' => $otherProfile?->photo_url,
                'is_verified' => $otherProfile?->isVerified() ?? false,
                'type_name' => $this->service?->serviceType?->name ?? $other?->services()->first()?->serviceType?->name,
            ],
            'last_message' => [
                'preview' => $this->last_message_preview,
                'type' => $this->last_message_type,
                'at' => $this->last_message_at?->toISOString(),
            ],
            'unread_count' => $this->unreadCountFor((int) $viewer?->id),
            'created_at' => $this->created_at->toISOString(),
        ];
    }
}
