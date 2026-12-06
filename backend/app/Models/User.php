<?php

namespace App\Models;

use App\Enums\Role;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\URL;
use Laravel\Sanctum\HasApiTokens;

#[Fillable(['name', 'display_name', 'email', 'password', 'role', 'username', 'phone_whatsapp', 'photo_path', 'username_changed_count'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'role' => Role::class,
            'username_changed_count' => 'integer',
        ];
    }

    // -------------------------------------------------------------------------
    // Relasi
    // -------------------------------------------------------------------------

    /** @return HasOne<PartnerProfile> */
    public function partnerProfile()
    {
        return $this->hasOne(PartnerProfile::class);
    }

    /** @return HasMany<AdditionalProof> */
    public function additionalProofs()
    {
        return $this->hasMany(AdditionalProof::class);
    }

    /** @return HasMany<ProfileChangeLog> */
    public function changeLogs()
    {
        return $this->hasMany(ProfileChangeLog::class);
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    /**
     * Nama yang ditampilkan ke pengguna lain.
     * Mitra: display_name jika ada, fallback ke name.
     * Customer: name.
     */
    public function displayName(): string
    {
        return $this->display_name ?? $this->name;
    }

    /**
     * URL foto profil via signed route (10 menit) agar file tidak
     * bisa diakses tanpa otorisasi.
     * Bila tidak ada foto, kembalikan null (frontend pakai inisial).
     */
    public function photoUrl(): ?string
    {
        if (! $this->photo_path) {
            return null;
        }

        return URL::temporarySignedRoute(
            'profile.photo',
            now()->addMinutes(10),
            ['userId' => $this->id]
        );
    }

    /**
     * Normalisasi nomor WhatsApp ke format 62xxx (tanpa leading zero/plus).
     */
    public static function normalizePhone(string $phone): string
    {
        $phone = preg_replace('/\D/', '', $phone);
        if (str_starts_with($phone, '0')) {
            $phone = '62'.substr($phone, 1);
        } elseif (str_starts_with($phone, '62')) {
            // sudah benar
        } elseif (str_starts_with($phone, '8')) {
            $phone = '62'.$phone;
        }

        return $phone;
    }

    /**
     * Format nomor WhatsApp untuk tampilan (0xxx atau +62xxx).
     */
    public function formattedPhone(): ?string
    {
        if (! $this->phone_whatsapp) {
            return null;
        }
        // Simpan 62xxx, tampilkan sebagai +62 xxx-xxxx-xxxx
        $digits = $this->phone_whatsapp;
        if (str_starts_with($digits, '62')) {
            return '+'.$digits;
        }

        return $digits;
    }
}
