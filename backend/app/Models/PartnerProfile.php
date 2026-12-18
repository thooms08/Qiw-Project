<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Crypt;

/**
 * Profil lengkap Mitra.
 *
 * @property string $verification_status pending|approved|rejected|draft
 * @property string|null $nik_encrypted
 * @property string|null $legal_name nama sesuai KTP (terkunci)
 */
#[Fillable([
    'user_id',
    'service_type',
    'service_category',
    'service_category_risk',
    'verification_status',
    'verified_at',
    'rejection_reason',
    'nik_encrypted',
    'nik_hash',
    'legal_name',
    'birth_place',
    'birth_date',
    'gender',
    'ktp_province_code',
    'ktp_province_name',
    'ktp_regency_code',
    'ktp_regency_name',
    'ktp_district_code',
    'ktp_district_name',
    'ktp_village_code',
    'ktp_village_name',
    'ktp_address_detail',
    'ktp_postal_code',
    'domicile_same_as_ktp',
    'domicile_province_code',
    'domicile_province_name',
    'domicile_regency_code',
    'domicile_regency_name',
    'domicile_district_code',
    'domicile_district_name',
    'domicile_village_code',
    'domicile_village_name',
    'domicile_address_detail',
    'domicile_postal_code',
    'latitude',
    'longitude',
    'physical_answers',
    'ktp_photo_path',
    'selfie_photo_path',
    'rating_avg',
    'completed_jobs',
    'experience_years',
])]
class PartnerProfile extends Model
{
    protected function casts(): array
    {
        return [
            'birth_date' => 'date',
            'domicile_same_as_ktp' => 'boolean',
            'physical_answers' => 'array',
            'latitude' => 'float',
            'longitude' => 'float',
            'verified_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return HasMany<AdditionalProof, $this> */
    public function additionalProofs(): HasMany
    {
        return $this->hasMany(AdditionalProof::class, 'user_id', 'user_id');
    }

    public function isApproved(): bool
    {
        return $this->verification_status === 'approved';
    }

    /** Alias isApproved() — status 'verified' juga diterima untuk kompatibilitas. */
    public function isVerified(): bool
    {
        return in_array($this->verification_status, ['approved', 'verified'], true);
    }

    /** NIK terenkripsi. */
    public static function encryptNik(string $nik): string
    {
        return Crypt::encryptString($nik);
    }

    /** Dekripsi NIK (admin/pemilik saja). */
    public function decryptNik(): ?string
    {
        if (! $this->nik_encrypted) {
            return null;
        }

        try {
            return Crypt::decryptString($this->nik_encrypted);
        } catch (\Throwable) {
            return null;
        }
    }

    /** Hash deterministik NIK untuk cek keunikan. */
    public static function nikHash(string $nik): string
    {
        return hash('sha256', config('app.key') . $nik);
    }

    /** Kolom identitas KTP yang terkunci (tidak boleh diubah via profil). */
    public static function lockedFields(): array
    {
        return [
            'nik_encrypted',
            'nik_hash',
            'legal_name',
            'birth_place',
            'birth_date',
            'gender',
            'ktp_province_code',
            'ktp_province_name',
            'ktp_regency_code',
            'ktp_regency_name',
            'ktp_district_code',
            'ktp_district_name',
            'ktp_village_code',
            'ktp_village_name',
            'ktp_address_detail',
            'ktp_postal_code',
            'ktp_photo_path',
            'selfie_photo_path',
            'verification_status',
            'verified_at',
            'rejection_reason',
            'service_type',
            'service_category',
            'service_category_risk',
        ];
    }
}
