<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Kategori layanan berdasarkan tingkat risiko.
 *
 * @property string $risk_level low|medium|high
 * @property bool $requires_admin_verification
 */
#[Fillable([
    'name',
    'slug',
    'description',
    'risk_level',
    'requires_admin_verification',
    'min_photos',
    'min_videos',
    'min_certificates',
    'sort_order',
])]
class Category extends Model
{
    protected function casts(): array
    {
        return [
            'requires_admin_verification' => 'boolean',
            'min_photos' => 'integer',
            'min_videos' => 'integer',
            'min_certificates' => 'integer',
            'sort_order' => 'integer',
        ];
    }

    /** @return HasMany<ServiceType, $this> */
    public function serviceTypes(): HasMany
    {
        return $this->hasMany(ServiceType::class);
    }

    /** Label risiko untuk ditampilkan ke pengguna. */
    public function riskLabel(): string
    {
        return match ($this->risk_level) {
            'low' => 'Risiko rendah',
            'medium' => 'Risiko menengah',
            'high' => 'Risiko tinggi',
        };
    }
}
