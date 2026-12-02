<?php

use App\Models\Conversation;
use Illuminate\Support\Facades\Broadcast;

/**
 * Otorisasi private channel per-percakapan.
 * Hanya peserta (customer atau partner) yang diizinkan.
 */
Broadcast::channel('conversation.{uuid}', function ($user, string $uuid) {
    $conversation = Conversation::where('uuid', $uuid)->first();

    if (! $conversation) {
        return false;
    }

    return $conversation->hasParticipant($user);
});

/**
 * Otorisasi private channel per-pengguna.
 * Hanya pengguna itu sendiri yang diizinkan.
 */
Broadcast::channel('user.{id}', function ($user, int $id) {
    return (int) $user->id === $id;
});
