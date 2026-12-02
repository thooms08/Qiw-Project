<?php

namespace App\Policies;

use App\Models\Message;
use App\Models\User;

/**
 * Hanya peserta percakapan yang bisa melihat gambar pesan.
 */
class MessagePolicy
{
    public function viewImage(User $user, Message $message): bool
    {
        return $message->conversation->hasParticipant($user);
    }
}
