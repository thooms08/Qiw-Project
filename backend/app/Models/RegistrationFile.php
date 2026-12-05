<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Berkas pendaftaran Mitra. Jalur relatif di storage privat.
 *
 * @property string $kind ktp|selfie|proof_photo|proof_video|certificate
 */
#[Fillable(['registration_id', 'kind', 'path', 'mime', 'size', 'duration_seconds'])]
class RegistrationFile extends Model
{
    protected function casts(): array
    {
        return [
            'size' => 'integer',
            'duration_seconds' => 'integer',
        ];
    }

    /** @return BelongsTo<PartnerRegistration, $this> */
    public function registration(): BelongsTo
    {
        return $this->belongsTo(PartnerRegistration::class, 'registration_id');
    }
}
