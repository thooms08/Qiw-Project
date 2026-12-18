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
    public function verifyCurrent(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'current_password' => ['required', 'string'],
        ]);
        $user = $request->user();
        $throttleKey = 'password-verify:'.$user->id;

        if (RateLimiter::tooManyAttempts($throttleKey, 20)) {
            return response()->json([
                'message' => 'Terlalu banyak pemeriksaan password. Tunggu sebentar.',
            ], 429);
        }

        RateLimiter::hit($throttleKey, 60);

        return response()->json([
            'valid' => $user->has_password && Hash::check($validated['current_password'], $user->password),
        ]);
    }

    /**
     * Buat password pertama untuk akun yang daftar lewat Google (tanpa password lama).
     */
    public function set(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user->has_password) {
            return response()->json([
                'message' => 'Akun ini sudah memiliki password. Gunakan menu ubah password.',
            ], 422);
        }

        if (RateLimiter::tooManyAttempts('password-set:'.$user->id, 5)) {
            return response()->json(['message' => 'Terlalu banyak percobaan. Tunggu beberapa menit.'], 429);
        }
        RateLimiter::hit('password-set:'.$user->id, 300);

        $request->validate([
            'password' => ['required', 'string', 'confirmed', Password::min(8)],
        ], [
            'password.confirmed' => 'Konfirmasi password belum sama.',
            'password.min' => 'Password minimal 8 karakter.',
        ]);

        $user->forceFill([
            'password' => $request->input('password'),
            'has_password' => true,
        ])->save();

        ProfileChangeLog::record($user->id, 'password', null, 'set', $request->ip());

        return response()->json(['message' => 'Password berhasil dibuat. Sekarang kamu juga bisa masuk dengan email dan password.']);
    }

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
        $currentTokenId = $user->currentAccessToken()->id;
        $user->tokens()->where('id', '!=', $currentTokenId)->delete();

        ProfileChangeLog::record($user->id, 'password', null, null, $request->ip());

        return response()->json([
            'message' => 'Password berhasil diubah. Semua sesi di perangkat lain telah diakhiri.',
        ]);
    }
}
