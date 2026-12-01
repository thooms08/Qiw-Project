<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Profil mitra: biodata, lokasi, status verifikasi.
 *
 * @property string $verification_status verified|pending|rejected
 */
#[Fillable([
    'user_id', 'bio', 'address', 'city', 'latitude', 'longitude',
    'photo_url', 'experience_years', 'completed_jobs',
    'verification_status', 'verified_at',
])]
class PartnerProfile extends Model
{
    protected function casts(): array
    {
        return [
            'latitude' => 'float',
            'longitude' => 'float',
            'experience_years' => 'integer',
            'completed_jobs' => 'integer',
            'verified_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return HasMany<PartnerMedia, $this> */
    public function media(): HasMany
    {
        return $this->hasMany(PartnerMedia::class, 'user_id', 'user_id');
    }

    /** @return HasMany<PartnerCertificate, $this> */
    public function certificates(): HasMany
    {
        return $this->hasMany(PartnerCertificate::class, 'user_id', 'user_id');
    }

    public function isVerified(): bool
    {
        return $this->verification_status === 'verified';
    }
}
