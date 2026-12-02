<?php

namespace App\Policies;

use App\Models\Conversation;
use App\Models\User;

/**
 * Hanya peserta percakapan (customer atau partner) yang bisa mengakses.
 */
class ConversationPolicy
{
    public function view(User $user, Conversation $conversation): bool
    {
        return $conversation->hasParticipant($user);
    }

    public function sendMessage(User $user, Conversation $conversation): bool
    {
        return $conversation->hasParticipant($user);
    }
}
