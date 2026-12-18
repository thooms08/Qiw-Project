<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Crypt;

/**
 * Pendaftaran Mitra (wizard, 7 langkah).
 * NIK disimpan terenkripsi; hash SHA-256 dipakai untuk cek keunikan.
 *
 * @property string $status draft|pending|approved|rejected
 */
#[Fillable([
    'user_id',
    'service_type_id',
    'status',
    'nik_encrypted',
    'nik_hash',
    'full_name',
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
    'current_step',
    'submitted_at',
    'reviewed_by',
    'reviewed_at',
    'rejection_reason',
    'submission_count',
    'rejection_history',
])]
class PartnerRegistration extends Model
{
    protected function casts(): array
    {
        return [
            'birth_date' => 'date',
            'domicile_same_as_ktp' => 'boolean',
            'physical_answers' => 'array',
            'latitude' => 'float',
            'longitude' => 'float',
            'current_step' => 'integer',
            'submission_count' => 'integer',
            'rejection_history' => 'array',
            'submitted_at' => 'datetime',
            'reviewed_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<ServiceType, $this> */
    public function serviceType(): BelongsTo
    {
        return $this->belongsTo(ServiceType::class);
    }

    /** @return HasMany<RegistrationFile, $this> */
    public function files(): HasMany
    {
        return $this->hasMany(RegistrationFile::class, 'registration_id');
    }

    public function isDraft(): bool
    {
        return $this->status === 'draft';
    }

    public function isPending(): bool
    {
        return $this->status === 'pending';
    }

    public function isApproved(): bool
    {
        return $this->status === 'approved';
    }

    public function isRejected(): bool
    {
        return $this->status === 'rejected';
    }

    /**
     * Catat penolakan: simpan alasan lama ke riwayat dan perbarui alasan aktif.
     */
    public function recordRejection(int $reviewedBy, string $reason): void
    {
        $history = $this->rejection_history ?? [];
        if ($this->rejection_reason) {
            $history[] = [
                'reason' => $this->rejection_reason,
                'rejected_at' => $this->reviewed_at?->toISOString(),
            ];
        }

        $this->update([
            'status' => 'rejected',
            'reviewed_by' => $reviewedBy,
            'reviewed_at' => now(),
            'rejection_reason' => $reason,
            'rejection_history' => $history,
        ]);
    }

    /**
     * Tandai pengajuan ulang: status kembali pending, jumlah pengajuan bertambah.
     */
    public function markResubmitted(): void
    {
        $this->update([
            'status' => 'pending',
            'submitted_at' => now(),
            'reviewed_by' => null,
            'reviewed_at' => null,
            'rejection_reason' => null,
            'submission_count' => $this->submission_count + 1,
        ]);
    }

    /**
     * Hitung berkas per jenis untuk tampilan progres di frontend.
     *
     * @return array<string, int>
     */
    public function fileCountByKind(): array
    {
        $counts = ['ktp' => 0, 'selfie' => 0, 'proof_photo' => 0, 'proof_video' => 0, 'certificate' => 0];
        foreach ($this->files as $file) {
            if (isset($counts[$file->kind])) {
                $counts[$file->kind]++;
            }
        }

        return $counts;
    }

    /** Hash deterministik dari NIK untuk cek keunikan. */
    public static function nikHash(string $nik): string
    {
        return hash('sha256', config('app.key') . $nik);
    }

    /** Enkripsi NIK sebelum simpan. */
    public static function encryptNik(string $nik): string
    {
        return Crypt::encryptString($nik);
    }

    /** Dekripsi NIK (hanya admin dan pemilik). */
    public function decryptNik(): string
    {
        return Crypt::decryptString($this->nik_encrypted);
    }
}
