<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Login dan daftar dengan Google (khusus Customer).
 *
 * Alur:
 * 1. GET  /api/auth/google/redirect : buat parameter state (CSRF), arahkan ke Google.
 * 2. GET  /api/auth/google/callback : validasi state, tukar code ke Google, cari/buat Customer,
 *                                     lalu arahkan ke frontend membawa KODE SEKALI PAKAI (bukan token).
 * 3. POST /api/auth/google/exchange : frontend menukar kode sekali pakai dengan token Sanctum.
 *
 * Token Sanctum tidak pernah muncul di URL. Kode berumur 5 menit dan hanya bisa dipakai sekali.
 */
class GoogleAuthController extends Controller
{
    private const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';

    private const TOKEN_URL = 'https://oauth2.googleapis.com/token';

    private const USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';

    private const STATE_TTL_SECONDS = 600;

    private const CODE_TTL_SECONDS = 300;

    public function redirect(): RedirectResponse
    {
        if (! $this->isConfigured()) {
            return $this->frontendRedirect(['error' => 'not_configured']);
        }

        $state = Str::random(40);
        Cache::put("google_oauth_state:{$state}", true, self::STATE_TTL_SECONDS);

        $query = http_build_query([
            'client_id' => config('services.google.client_id'),
            'redirect_uri' => $this->redirectUri(),
            'response_type' => 'code',
            'scope' => 'openid email profile',
            'state' => $state,
            'prompt' => 'select_account',
            'access_type' => 'online',
        ]);

        return redirect()->away(self::AUTH_URL.'?'.$query);
    }

    public function callback(Request $request): RedirectResponse
    {
        if ($request->filled('error')) {
            return $this->frontendRedirect(['error' => 'cancelled']);
        }

        $state = (string) $request->query('state', '');
        if ($state === '' || ! Cache::pull("google_oauth_state:{$state}")) {
            return $this->frontendRedirect(['error' => 'invalid_state']);
        }

        $code = (string) $request->query('code', '');
        if ($code === '') {
            return $this->frontendRedirect(['error' => 'failed']);
        }

        try {
            $profile = $this->fetchGoogleProfile($code);
        } catch (\Throwable $e) {
            Log::warning('Google OAuth gagal: '.$e->getMessage());

            return $this->frontendRedirect(['error' => 'failed']);
        }

        $googleId = (string) ($profile['sub'] ?? '');
        $email = mb_strtolower(trim((string) ($profile['email'] ?? '')));
        $verified = filter_var($profile['email_verified'] ?? false, FILTER_VALIDATE_BOOLEAN);

        if ($googleId === '' || $email === '' || ! $verified) {
            return $this->frontendRedirect(['error' => 'unverified_email']);
        }

        $isNew = false;

        /** @var User|null $user */
        $user = User::where('google_id', $googleId)->first();

        if (! $user) {
            $existing = User::whereRaw('LOWER(email) = ?', [$email])->first();

            if ($existing) {
                if ($existing->role !== Role::Customer) {
                    return $this->frontendRedirect(['error' => 'role_not_allowed']);
                }

                if (
                    $existing->has_password
                    || ($existing->google_id && ! hash_equals((string) $existing->google_id, $googleId))
                ) {
                    return $this->frontendRedirect(['error' => 'account_link_required']);
                }

                $existing->forceFill([
                    'google_id' => $googleId,
                    'google_email' => $email,
                ])->save();
                $user = $existing;
            } else {
                $user = $this->createCustomer($googleId, $email, $profile);
                $isNew = true;
            }
        }

        if ($user->role !== Role::Customer) {
            return $this->frontendRedirect(['error' => 'role_not_allowed']);
        }

        if ($user->is_suspended) {
            return $this->frontendRedirect(['error' => 'suspended']);
        }

        $oneTime = (string) Str::uuid();
        Cache::put("google_login_code:{$oneTime}", ['user_id' => $user->id, 'is_new' => $isNew], self::CODE_TTL_SECONDS);

        return $this->frontendRedirect(['code' => $oneTime]);
    }

    public function exchange(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:64'],
        ]);

        $payload = Cache::pull('google_login_code:'.$validated['code']);
        if (! $payload) {
            return response()->json([
                'message' => 'Kode masuk Google sudah tidak berlaku. Silakan coba lagi.',
            ], 422);
        }

        /** @var User|null $user */
        $user = User::find($payload['user_id']);
        if (! $user || $user->role !== Role::Customer) {
            return response()->json(['message' => 'Akun tidak dapat masuk dengan Google.'], 403);
        }

        if ($user->is_suspended) {
            return response()->json([
                'message' => 'Akun Anda sedang ditangguhkan. Hubungi layanan bantuan QIW untuk informasi lebih lanjut.',
            ], 403);
        }

        $user->tokens()->delete();
        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role->value,
                'has_password' => (bool) $user->has_password,
            ],
            'token' => $token,
            'is_new' => (bool) ($payload['is_new'] ?? false),
            'needs_location' => ! $user->hasCompleteLocation(),
        ]);
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    private function isConfigured(): bool
    {
        return filled(config('services.google.client_id')) && filled(config('services.google.client_secret'));
    }

    private function redirectUri(): string
    {
        return (string) config('services.google.redirect');
    }

    /**
     * @param  array<string, string>  $params
     */
    private function frontendRedirect(array $params): RedirectResponse
    {
        $base = rtrim((string) config('xendit.frontend_url', config('app.url')), '/');

        return redirect()->away($base.'/auth/google/callback?'.http_build_query($params));
    }

    /**
     * Tukar authorization code dengan profil Google yang terverifikasi.
     *
     * @return array<string, mixed>
     */
    private function fetchGoogleProfile(string $code): array
    {
        $token = Http::asForm()->timeout(15)->post(self::TOKEN_URL, [
            'code' => $code,
            'client_id' => config('services.google.client_id'),
            'client_secret' => config('services.google.client_secret'),
            'redirect_uri' => $this->redirectUri(),
            'grant_type' => 'authorization_code',
        ])->throw()->json();

        $accessToken = $token['access_token'] ?? null;
        if (! $accessToken) {
            throw new \RuntimeException('Access token Google tidak diterima.');
        }

        return Http::withToken($accessToken)->timeout(15)->get(self::USERINFO_URL)->throw()->json();
    }

    /**
     * @param  array<string, mixed>  $profile
     */
    private function createCustomer(string $googleId, string $email, array $profile): User
    {
        $name = trim((string) ($profile['name'] ?? '')) ?: Str::before($email, '@');
        $name = Str::limit($name, 100, '');

        $user = User::create([
            'name' => $name,
            'display_name' => $name,
            'email' => $email,
            // Password acak panjang: akun Google belum punya password sampai pengguna membuatnya sendiri
            'password' => Str::random(48),
            'role' => Role::Customer,
            'username' => $this->uniqueUsername($email),
            'email_verified_at' => now(),
        ]);

        $user->forceFill([
            'google_id' => $googleId,
            'google_email' => $email,
            'has_password' => false,
        ])->save();

        $this->importPhoto($user, (string) ($profile['picture'] ?? ''));

        return $user;
    }

    private function uniqueUsername(string $email): string
    {
        $base = Str::of(Str::before($email, '@'))->lower()->replaceMatches('/[^a-z0-9._]/', '')->trim('._')->toString();
        $base = Str::limit($base !== '' ? $base : 'pengguna', 22, '');
        if (strlen($base) < 3) {
            $base = 'user'.$base;
        }

        $candidate = $base;
        $i = 0;
        while (User::where('username', $candidate)->exists() || in_array($candidate, ['admin', 'qiw', 'support', 'official', 'resmi'], true)) {
            $i++;
            $candidate = $base.random_int(10, 9999);
            if ($i > 20) {
                $candidate = $base.Str::lower(Str::random(6));
                break;
            }
        }

        return $candidate;
    }

    /**
     * Ambil foto profil Google (opsional). Gagal diam-diam bila tidak valid.
     */
    private function importPhoto(User $user, string $url): void
    {
        if ($url === '' || ! str_starts_with($url, 'https://')) {
            return;
        }

        try {
            $response = Http::timeout(10)->get($url);
            if (! $response->successful()) {
                return;
            }

            $body = $response->body();
            if ($body === '' || strlen($body) > 2 * 1024 * 1024) {
                return;
            }

            $image = @imagecreatefromstring($body);
            if (! $image) {
                return;
            }

            $filename = 'assets/profiles/'.Str::random(40).'.webp';
            $fullPath = Storage::disk('local')->path($filename);
            if (! is_dir(dirname($fullPath))) {
                mkdir(dirname($fullPath), 0755, true);
            }

            $ok = imagewebp($image, $fullPath, 82);
            imagedestroy($image);

            if ($ok) {
                $user->update(['photo_path' => $filename]);
            }
        } catch (\Throwable $e) {
            Log::info('Foto Google tidak diimpor: '.$e->getMessage());
        }
    }
}
