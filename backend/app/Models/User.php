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

#[Fillable([
    'name', 'display_name', 'email', 'password', 'role', 'username',
    'phone_whatsapp', 'photo_path', 'username_changed_count',
    'is_suspended', 'suspension_reason', 'suspended_at',
    'location_province_code', 'location_province_name',
    'location_regency_code', 'location_regency_name',
    'location_district_code', 'location_district_name',
    'location_village_code', 'location_village_name',
    'location_address_detail', 'location_landmark',
    'location_latitude', 'location_longitude',
])]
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
            'is_suspended' => 'boolean',
            'has_password' => 'boolean',
            'suspended_at' => 'datetime',
            'location_latitude' => 'float',
            'location_longitude' => 'float',
        ];
    }

    /** Lokasi profil Customer sudah lengkap (cukup untuk membuat order). */
    public function hasCompleteLocation(): bool
    {
        return ! empty($this->location_province_code)
            && ! empty($this->location_regency_code)
            && ! empty($this->location_address_detail)
            && $this->location_latitude !== null
            && $this->location_longitude !== null;
    }

    // -------------------------------------------------------------------------
    // Relasi (dari main: katalog, chat; dari profile: profil, bukti)
    // -------------------------------------------------------------------------

    /** Profil mitra — alias untuk kompatibilitas dengan kode katalog & chat di main. */
    public function profile(): HasOne
    {
        return $this->hasOne(PartnerProfile::class);
    }

    /** Profil mitra (nama eksplisit dipakai fitur profil). */
    public function partnerProfile(): HasOne
    {
        return $this->hasOne(PartnerProfile::class);
    }

    /** Layanan katalog milik mitra. */
    public function services(): HasMany
    {
        return $this->hasMany(Service::class);
    }

    /** Percakapan sebagai customer. */
    public function customerConversations(): HasMany
    {
        return $this->hasMany(Conversation::class, 'customer_id');
    }

    /** Percakapan sebagai mitra. */
    public function partnerConversations(): HasMany
    {
        return $this->hasMany(Conversation::class, 'partner_id');
    }

    /** Bukti tambahan Mitra. */
    public function additionalProofs(): HasMany
    {
        return $this->hasMany(AdditionalProof::class);
    }

    /** Riwayat perubahan data sensitif. */
    public function changeLogs(): HasMany
    {
        return $this->hasMany(ProfileChangeLog::class);
    }

    /** Rekening bank / e-wallet Mitra. */
    public function bankAccounts(): HasMany
    {
        return $this->hasMany(PartnerBankAccount::class);
    }

    /** Penarikan saldo Mitra. */
    public function withdrawals(): HasMany
    {
        return $this->hasMany(Withdrawal::class, 'partner_id');
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    /** Nama yang ditampilkan ke pengguna lain. */
    public function displayName(): string
    {
        return $this->display_name ?? $this->name;
    }

    /** URL foto profil via signed route (10 menit). Null jika tidak ada foto. */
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

    /** Normalisasi nomor WhatsApp ke format 62xxx. */
    public static function normalizePhone(string $phone): string
    {
        $phone = preg_replace('/\D/', '', $phone);
        if (str_starts_with($phone, '0')) {
            $phone = '62'.substr($phone, 1);
        } elseif (str_starts_with($phone, '8')) {
            $phone = '62'.$phone;
        }

        return $phone;
    }

    /** Format nomor WhatsApp untuk tampilan. */
    public function formattedPhone(): ?string
    {
        if (! $this->phone_whatsapp) {
            return null;
        }

        return str_starts_with($this->phone_whatsapp, '62')
            ? '+'.$this->phone_whatsapp
            : $this->phone_whatsapp;
    }
}
