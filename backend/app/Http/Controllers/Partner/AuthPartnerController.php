<?php

namespace App\Http\Controllers\Partner;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Models\PartnerProfile;
use App\Models\PartnerRegistration;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;

/**
 * Pembuatan akun Mitra + draft pendaftaran (langkah 2 wizard).
 */
class AuthPartnerController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['nullable', 'string', 'max:100'],
            'email' => ['required', 'email', 'max:150', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ], [
            'email.unique' => 'Email sudah terdaftar. Masuk dengan email ini atau gunakan email lain.',
            'password.min' => 'Password minimal 8 karakter.',
            'password.confirmed' => 'Konfirmasi password belum sama.',
        ]);

        // Rate limit pembuatan akun per IP
        if (RateLimiter::tooManyAttempts('register-ip:'.$request->ip(), 30)) {
            return response()->json([
                'message' => 'Terlalu banyak percobaan pendaftaran. Tunggu sebentar lalu coba lagi.',
            ], 429);
        }
        RateLimiter::hit('register-ip:'.$request->ip(), 300);

        $user = User::create([
            'name' => $validated['name'] ?? 'Mitra Baru',
            'email' => $validated['email'],
            'password' => Hash::make($validated['password']),
            'role' => Role::Partner,
            'email_verified_at' => now(),
        ]);

        // Profile mitra: status pending sejak awal (semua tingkat wajib verifikasi admin)
        PartnerProfile::create([
            'user_id' => $user->id,
            'verification_status' => 'pending',
        ]);

        // NIK sementara: hash unik dari id (wajib diisi ulang di langkah 3)
        $registration = PartnerRegistration::create([
            'user_id' => $user->id,
            'nik_encrypted' => PartnerRegistration::encryptNik('PENDING-'.$user->id),
            'nik_hash' => PartnerRegistration::nikHash('PENDING-'.$user->id),
            'full_name' => $validated['name'] ?? 'Mitra Baru',
            'current_step' => 3,
        ]);

        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role->value,
            ],
            'token' => $token,
            'registration' => [
                'status' => $registration->status,
                'current_step' => $registration->current_step,
            ],
        ], 201);
    }
}
