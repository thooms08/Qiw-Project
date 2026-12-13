<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Layanan katalog milik mitra dengan tarif dinamis.
 *
 * @property string $price_unit minute|hour|day
 */
#[Fillable([
    'user_id', 'service_type_id', 'title', 'slug', 'description', 'area',
    'price_amount', 'price_unit', 'min_duration', 'photos', 'video_url',
    'is_featured', 'views_count', 'is_published', 'rating_avg', 'reviews_count',
])]
class Service extends Model
{
    protected function casts(): array
    {
        return [
            'price_amount' => 'float',
            'min_duration' => 'integer',
            'photos' => 'array',
            'is_featured' => 'boolean',
            'views_count' => 'integer',
            'is_published' => 'boolean',
            'rating_avg' => 'float',
            'reviews_count' => 'integer',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function partner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /** @return BelongsTo<ServiceType, $this> */
    public function serviceType(): BelongsTo
    {
        return $this->belongsTo(ServiceType::class);
    }

    /** @return HasMany<Review, $this> */
    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class);
    }

    /**
     * Cakupan: hanya layanan dari mitra yang sudah terverifikasi dan tidak ditangguhkan.
     * Layanan milik mitra tanpa profil atau belum terverifikasi tidak boleh tampil.
     */
    public function scopeVerifiedPartner(Builder $query): Builder
    {
        // Status mitra: 'verified' di partner_profiles (branch lama) ATAU
        // 'approved' yang dipakai oleh kode baru. Cek keduanya agar kompatibel.
        return $query->whereHas('partner', function (Builder $q): void {
            $q->where(function ($inner): void {
                $inner->whereNull('is_suspended')->orWhere('is_suspended', false);
            })->whereHas('profile', function (Builder $pq): void {
                $pq->whereIn('verification_status', ['verified', 'approved']);
            });
        });
    }

    public function scopePublished(Builder $query): Builder
    {
        return $query->where('is_published', true);
    }

    /**
     * Konversi satuan durasi ke menit.
     */
    public static function unitToMinutes(string $unit, int $duration): int
    {
        $perUnit = match ($unit) {
            'minute' => 1,
            'hour' => 60,
            'day' => 1440,
            default => 60,
        };

        return $duration * $perUnit;
    }

    /**
     * Hitung tarif untuk satuan tertentu dari tarif dasar layanan.
     * Basis: tarif per menit (setara) agar konversi konsisten.
     *
     * @return array<string, int> tarif per menit, per jam, dan per hari (rupiah, dibulatkan ke atas).
     */
    public function priceRates(): array
    {
        $minutesInUnit = match ($this->price_unit) {
            'minute' => 1,
            'hour' => 60,
            'day' => 1440,
        };

        // Tarif per menit eksak, lalu dikonversi naik tanpa drift pembulatan.
        $perMinuteExact = $this->price_amount / $minutesInUnit;

        $ceil = static fn (float $value): int => (int) ceil(round($value, 6));

        return [
            'minute' => $ceil($perMinuteExact),
            'hour' => $ceil($perMinuteExact * 60),
            'day' => $ceil($perMinuteExact * 1440),
        ];
    }

    /**
     * Hitung estimasi biaya untuk durasi + satuan pilihan customer.
     */
    public function estimateCost(string $unit, int $duration): int
    {
        $rates = $this->priceRates();

        return (int) ceil($rates[$unit] * $duration);
    }

    /**
     * Sinkronkan agregat rating & jumlah ulasan dari tabel reviews.
     * Hanya menghitung ulasan aktif (tidak termasuk yang soft-deleted).
     */
    public function refreshRatingAggregates(): void
    {
        $active = $this->reviews()->whereNull('deleted_at');
        $this->update([
            'rating_avg' => round((float) $active->avg('rating'), 2),
            'reviews_count' => $active->count(),
        ]);
    }
}
