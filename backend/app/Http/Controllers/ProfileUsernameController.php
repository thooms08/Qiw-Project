<?php

namespace App\Http\Controllers;

use App\Models\ProfileChangeLog;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;

/**
 * Kelola username: cek ketersediaan dan ubah.
 * Batas: maksimal 3 kali ubah per akun (tercatat di username_changed_count).
 */
class ProfileUsernameController extends Controller
{
    private const MAX_CHANGES = 3;

    private const RESERVED = [
        'admin',
        'administrator',
        'support',
        'qiw',
        'official',
        'resmi',
        'help',
        'root',
        'system',
        'mod',
        'moderator',
        'cs',
    ];

    public function check(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'username' => [
                'required',
                'string',
                'min:3',
                'max:30',
                'regex:/^[a-z0-9][a-z0-9._]*[a-z0-9]$|^[a-z0-9]$/'
            ],
        ], [
            'username.regex' => 'Username hanya boleh huruf kecil, angka, titik, atau garis bawah, serta tidak diawali/diakhiri karakter pemisah.',
        ]);

        $username = strtolower($validated['username']);

        if (in_array($username, self::RESERVED, true)) {
            return response()->json(['available' => false, 'reason' => 'username_reserved']);
        }

        $taken = User::whereRaw('LOWER(username) = ?', [$username])
            ->where('id', '!=', $request->user()->id)
            ->exists();

        return response()->json(['available' => ! $taken]);
    }

    public function update(Request $request): JsonResponse
    {
        if (RateLimiter::tooManyAttempts('username-change:' . $request->user()->id, 5)) {
            return response()->json(['message' => 'Terlalu banyak percobaan. Tunggu sebentar.'], 429);
        }
        RateLimiter::hit('username-change:' . $request->user()->id, 3600);

        $user = $request->user();

        if ($user->username_changed_count >= self::MAX_CHANGES) {
            return response()->json([
                'message' => 'Username sudah diubah sebanyak ' . self::MAX_CHANGES . ' kali dan tidak bisa diubah lagi. Hubungi bantuan bila perlu.',
            ], 422);
        }

        $validated = $request->validate([
            'username' => [
                'required',
                'string',
                'min:3',
                'max:30',
                'regex:/^[a-z0-9][a-z0-9._]*[a-z0-9]$|^[a-z0-9]$/',
            ],
        ], [
            'username.regex' => 'Username hanya boleh huruf kecil, angka, titik, atau garis bawah.',
        ]);

        $newUsername = strtolower($validated['username']);

        if (in_array($newUsername, self::RESERVED, true)) {
            return response()->json([
                'message' => 'Validasi gagal.',
                'errors' => ['username' => ['Username ini tidak tersedia.']],
            ], 422);
        }

        $taken = User::whereRaw('LOWER(username) = ?', [$newUsername])
            ->where('id', '!=', $user->id)
            ->lockForUpdate()
            ->exists();

        if ($taken) {
            return response()->json([
                'message' => 'Validasi gagal.',
                'errors' => ['username' => ['Username ini sudah dipakai orang lain.']],
            ], 422);
        }

        $oldUsername = $user->username;
        $user->username = $newUsername;
        $user->username_changed_count = $user->username_changed_count + 1;
        $user->save();

        ProfileChangeLog::record($user->id, 'username', $oldUsername, $newUsername, $request->ip());

        return response()->json([
            'username' => $user->username,
            'username_changed_count' => $user->username_changed_count,
            'changes_remaining' => max(0, self::MAX_CHANGES - $user->username_changed_count),
            'message' => 'Username berhasil diperbarui.',
        ]);
    }
}
