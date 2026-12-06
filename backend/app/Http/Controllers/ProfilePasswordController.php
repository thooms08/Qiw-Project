<?php

namespace App\Http\Controllers;

use App\Models\ProfileChangeLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\Rules\Password;

/**
 * Ubah password: wajib isi password saat ini, password baru berbeda,
 * lalu cabut semua token lain (sesi di perangkat lain).
 */
class ProfilePasswordController extends Controller
{
    public function update(Request $request): JsonResponse
    {
        if (RateLimiter::tooManyAttempts('password-change:'.$request->user()->id, 5)) {
            return response()->json(['message' => 'Terlalu banyak percobaan. Tunggu beberapa menit.'], 429);
        }
        RateLimiter::hit('password-change:'.$request->user()->id, 300);

        $request->validate([
            'current_password' => ['required', 'string', 'current_password'],
            'password' => ['required', 'string', 'confirmed', Password::min(8)],
        ], [
            'current_password.current_password' => 'Password saat ini tidak sesuai.',
            'password.confirmed' => 'Konfirmasi password baru belum sama.',
            'password.min' => 'Password baru minimal 8 karakter.',
        ]);

        $user = $request->user();

        if (Hash::check($request->input('password'), $user->password)) {
            return response()->json([
                'message' => 'Validasi gagal.',
                'errors' => ['password' => ['Password baru tidak boleh sama dengan password saat ini.']],
            ], 422);
        }

        $user->update(['password' => $request->input('password')]);

        // Cabut semua token lain, pertahankan token yang sedang dipakai
        $currentTokenId = $user->currentAccessToken()->id;
        $user->tokens()->where('id', '!=', $currentTokenId)->delete();

        ProfileChangeLog::record($user->id, 'password', null, null, $request->ip());

        return response()->json([
            'message' => 'Password berhasil diubah. Semua sesi di perangkat lain telah diakhiri.',
        ]);
    }
}
