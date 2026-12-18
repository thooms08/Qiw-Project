<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Pengajuan ubah alamat domisili Mitra yang memerlukan persetujuan Admin.
 *
 * @property string $status pending|approved|rejected|cancelled
 */
#[Fillable([
    'user_id',
    'old_province_code',
    'old_province_name',
    'old_regency_code',
    'old_regency_name',
    'old_district_code',
    'old_district_name',
    'old_village_code',
    'old_village_name',
    'old_address_detail',
    'old_postal_code',
    'old_latitude',
    'old_longitude',
    'new_province_code',
    'new_province_name',
    'new_regency_code',
    'new_regency_name',
    'new_district_code',
    'new_district_name',
    'new_village_code',
    'new_village_name',
    'new_address_detail',
    'new_postal_code',
    'new_latitude',
    'new_longitude',
    'status',
    'rejection_reason',
    'reviewed_by',
    'reviewed_at',
    'cancelled_at',
])]
class PartnerAddressChangeRequest extends Model
{
    protected function casts(): array
    {
        return [
            'old_latitude' => 'float',
            'old_longitude' => 'float',
            'new_latitude' => 'float',
            'new_longitude' => 'float',
            'reviewed_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<User, $this> */
    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function isPending(): bool
    {
        return $this->status === 'pending';
    }

    /** @return array<string, mixed> */
    public function oldAddressArray(): array
    {
        return [
            'province_code' => $this->old_province_code,
            'province_name' => $this->old_province_name,
            'regency_code' => $this->old_regency_code,
            'regency_name' => $this->old_regency_name,
            'district_code' => $this->old_district_code,
            'district_name' => $this->old_district_name,
            'village_code' => $this->old_village_code,
            'village_name' => $this->old_village_name,
            'address_detail' => $this->old_address_detail,
            'postal_code' => $this->old_postal_code,
            'latitude' => $this->old_latitude,
            'longitude' => $this->old_longitude,
        ];
    }

    /** @return array<string, mixed> */
    public function newAddressArray(): array
    {
        return [
            'province_code' => $this->new_province_code,
            'province_name' => $this->new_province_name,
            'regency_code' => $this->new_regency_code,
            'regency_name' => $this->new_regency_name,
            'district_code' => $this->new_district_code,
            'district_name' => $this->new_district_name,
            'village_code' => $this->new_village_code,
            'village_name' => $this->new_village_name,
            'address_detail' => $this->new_address_detail,
            'postal_code' => $this->new_postal_code,
            'latitude' => $this->new_latitude,
            'longitude' => $this->new_longitude,
        ];
    }
}
