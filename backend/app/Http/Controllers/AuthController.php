<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    /**
     * Login pengguna dan kembalikan Sanctum token.
     * Membedakan pesan error saat email tidak terdaftar vs password salah.
     */
    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate(
            [
                'email' => ['required', 'email'],
                'password' => ['required', 'string'],
            ],
            [
                'email.required' => 'Email wajib diisi.',
                'email.email' => 'Format email belum benar. Contoh: nama@email.com',
                'password.required' => 'Password wajib diisi.',
            ]
        );

        $email = mb_strtolower(trim($credentials['email']));

        $throttleKey = 'login:'.$email.'|'.$request->ip();
        if (RateLimiter::tooManyAttempts($throttleKey, 10)) {
            return response()->json([
                'message' => 'Terlalu banyak percobaan masuk. Tunggu satu menit lalu coba lagi.',
            ], 429);
        }

        /** @var User|null $user */
        $user = User::whereRaw('LOWER(email) = ?', [$email])->first();

        if (! $user) {
            RateLimiter::hit($throttleKey, 60);

            $passwordMatchesAnyUser = User::query()
                ->orderByDesc('id')
                ->limit(30)
                ->pluck('password')
                ->contains(fn (string $hash) => Hash::check($credentials['password'], $hash));

            if (! $passwordMatchesAnyUser) {
                return response()->json([
                    'message' => 'Email dan password salah. Periksa kembali email dan password kamu.',
                    'errors' => [
                        'email' => ['Email salah atau belum terdaftar.'],
                        'password' => ['Password salah atau tidak cocok.'],
                    ],
                ], 422);
            }

            throw ValidationException::withMessages([
                'email' => ['Email salah atau belum terdaftar. Periksa kembali email kamu.'],
            ]);
        }

        if (! Hash::check($credentials['password'], $user->password)) {
            RateLimiter::hit($throttleKey, 60);

            throw ValidationException::withMessages([
                'password' => ['Password salah. Periksa kembali password kamu.'],
            ]);
        }

        RateLimiter::clear($throttleKey);

        // Tolak akun yang ditangguhkan (kecuali Admin tidak bisa ditangguhkan)
        if ($user->is_suspended) {
            return response()->json([
                'message' => 'Akun Anda sedang ditangguhkan. Hubungi layanan bantuan QIW untuk informasi lebih lanjut.',
            ], 403);
        }

        // Hapus token lama (single-session per perangkat)
        $user->tokens()->delete();

        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role->value,
            ],
            'token' => $token,
        ]);
    }

    /**
     * Registrasi akun Customer baru dan kembalikan Sanctum token.
     */
    public function register(Request $request): JsonResponse
    {
        if (RateLimiter::tooManyAttempts('register-ip:'.$request->ip(), 30)) {
            return response()->json([
                'message' => 'Terlalu banyak percobaan pendaftaran. Tunggu sebentar lalu coba lagi.',
            ], 429);
        }

        $validated = $request->validate(
            [
                'name' => ['required', 'string', 'min:2', 'max:100'],
                'email' => ['required', 'email', 'max:150'],
                'phone_whatsapp' => ['nullable', 'string', 'regex:/^(\+?62|0|8)\d{8,14}$/'],
                'password' => ['required', 'string', 'min:8', 'confirmed'],
            ],
            [
                'name.required' => 'Nama lengkap wajib diisi.',
                'name.min' => 'Nama minimal 2 karakter.',
                'email.required' => 'Email wajib diisi.',
                'email.email' => 'Format email belum benar. Contoh: nama@email.com',
                'phone_whatsapp.regex' => 'Format nomor WhatsApp belum valid. Contoh: 081234567890',
                'password.required' => 'Password wajib diisi.',
                'password.min' => 'Password minimal 8 karakter.',
                'password.confirmed' => 'Konfirmasi password belum sama.',
            ]
        );

        RateLimiter::hit('register-ip:'.$request->ip(), 300);

        $email = mb_strtolower(trim($validated['email']));
        if (User::whereRaw('LOWER(email) = ?', [$email])->exists()) {
            throw ValidationException::withMessages([
                'email' => ['Email sudah terdaftar. Masuk dengan email ini atau gunakan email lain.'],
            ]);
        }

        $rawPhone = isset($validated['phone_whatsapp']) ? trim($validated['phone_whatsapp']) : '';
        $normalizedPhone = $rawPhone !== '' ? User::normalizePhone($rawPhone) : null;

        if ($normalizedPhone && User::where('phone_whatsapp', $normalizedPhone)->exists()) {
            throw ValidationException::withMessages([
                'phone_whatsapp' => ['Nomor WhatsApp ini sudah terdaftar di akun lain.'],
            ]);
        }

        $cleanName = trim($validated['name']);
        $user = User::create([
            'name' => $cleanName,
            'display_name' => $cleanName,
            'email' => $email,
            'phone_whatsapp' => $normalizedPhone,
            'password' => Hash::make($validated['password']),
            'role' => Role::Customer,
            'email_verified_at' => now(),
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
        ], 201);
    }

    /**
     * Logout — cabut token aktif.
     */
    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['message' => 'Berhasil keluar.']);
    }

    /**
     * Kembalikan data user yang sedang login.
     */
    public function me(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        return response()->json([
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role->value,
            'has_password' => (bool) $user->has_password,
        ]);
    }
}
