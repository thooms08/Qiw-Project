<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Broadcast;
use Pusher\Pusher;

/**
 * Otorisasi private channel broadcasting untuk frontend terpisah (API).
 *
 * Pusher auth: client POST channel_name + socket_id, server memverifikasi
 * lewat routes/channels.php lalu menandatangani response dengan secret
 * (secret tidak pernah dikirim ke client).
 */
class BroadcastController extends Controller
{
    public function authenticate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'channel_name' => ['required', 'string'],
            'socket_id' => ['required', 'string'],
        ]);

        $channelName = $validated['channel_name'];
        $socketId = $validated['socket_id'];

        // Cek otorisasi lewat channel routes (closure di routes/channels.php)
        // Broadcast::auth butuh user terautentikasi (Sanctum via request).
        try {
            $result = Broadcast::auth($request);
        } catch (\Throwable $e) {
            return response()->json([
                'message' => 'Tidak berhak mengikuti channel ini.',
            ], 403);
        }

        // Jika channel privat dan user bukan peserta, auth melempar 403 response
        if (! is_array($result) || ! isset($result['auth'])) {
            return response()->json([
                'message' => 'Tidak berhak mengikuti channel ini.',
            ], 403);
        }

        return response()->json($result);
    }
}
