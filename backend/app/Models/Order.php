<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Str;

/**
 * Order / pesanan layanan.
 *
 * Semua nominal Rupiah sebagai integer.
 * Status hanya berubah lewat OrderStateService.
 *
 * @property-read Review|null $review
 */
#[Fillable([
    'code', 'customer_id', 'partner_id', 'service_id',
    'service_title', 'price_amount', 'price_unit', 'duration', 'subtotal', 'total',
    'payment_method', 'dp_amount', 'remaining_amount',
    'commission_rate', 'commission_amount', 'partner_net_amount',
    'status', 'payment_status',
    'schedule_type', 'scheduled_at',
    'location_province_code', 'location_province_name',
    'location_regency_code', 'location_regency_name',
    'location_district_code', 'location_district_name',
    'location_village_code', 'location_village_name',
    'location_address_detail', 'location_landmark', 'location_notes',
    'location_latitude', 'location_longitude',
    'tos_version', 'tos_agreed_at',
    'cancel_reason_code', 'cancel_reason_text', 'cancelled_by',
    'partner_start_latitude', 'partner_start_longitude', 'flagged_for_review',
    'customer_proofs_uploaded', 'partner_confirmed', 'settlement_done',
    'partner_response_deadline', 'payment_deadline', 'customer_proof_deadline',
    'eta_arrival_at', 'eta_minutes',
    'partner_arrived_at', 'arrived_latitude', 'arrived_longitude', 'arrived_distance_meters',
    'customer_at_location', 'waiting_timeout_at', 'customer_absent_claimed_at', 'no_show_auto_cancelled_at',
])]
class Order extends Model
{
    protected function casts(): array
    {
        return [
            'price_amount' => 'integer',
            'price_amount' => 'integer',
            'duration' => 'integer',
            'subtotal' => 'integer',
            'total' => 'integer',
            'dp_amount' => 'integer',
            'remaining_amount' => 'integer',
            'commission_rate' => 'integer',
            'commission_amount' => 'integer',
            'partner_net_amount' => 'integer',
            'flagged_for_review' => 'boolean',
            'customer_proofs_uploaded' => 'boolean',
            'partner_confirmed' => 'boolean',
            'settlement_done' => 'boolean',
            'scheduled_at' => 'datetime',
            'tos_agreed_at' => 'datetime',
            'partner_response_deadline' => 'datetime',
            'payment_deadline' => 'datetime',
            'customer_proof_deadline' => 'datetime',
            'eta_arrival_at' => 'datetime',
            'eta_minutes' => 'integer',
            'partner_arrived_at' => 'datetime',
            'arrived_latitude' => 'float',
            'arrived_longitude' => 'float',
            'arrived_distance_meters' => 'integer',
            'customer_at_location' => 'boolean',
            'waiting_timeout_at' => 'datetime',
            'customer_absent_claimed_at' => 'datetime',
            'no_show_auto_cancelled_at' => 'datetime',
            'location_latitude' => 'float',
            'location_longitude' => 'float',
            'partner_start_latitude' => 'float',
            'partner_start_longitude' => 'float',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (self $order): void {
            if (empty($order->code)) {
                $order->code = static::generateCode();
            }
        });
    }

    public static function generateCode(): string
    {
        do {
            // Format: QIW-YYYYMMDD-XXXXXX (tidak mudah ditebak)
            $code = 'QIW-'.now()->format('Ymd').'-'.strtoupper(Str::random(6));
        } while (static::where('code', $code)->exists());

        return $code;
    }

    // -------------------------------------------------------------------------
    // Relasi
    // -------------------------------------------------------------------------

    /** @return BelongsTo<User, $this> */
    public function customer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'customer_id');
    }

    /** @return BelongsTo<User, $this> */
    public function partner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'partner_id');
    }

    /** @return BelongsTo<Service, $this> */
    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }

    /** @return HasMany<OrderStatusHistory, $this> */
    public function statusHistories(): HasMany
    {
        return $this->hasMany(OrderStatusHistory::class)->orderBy('created_at');
    }

    /** @return HasMany<Payment, $this> */
    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    /** Pembayaran aktif (pending atau paid). */
    public function activePayment(): HasOne
    {
        return $this->hasOne(Payment::class)
            ->whereIn('status', ['pending', 'paid'])
            ->latestOfMany();
    }

    /** @return HasOne<OrderDurationChangeRequest, $this> */
    public function latestDurationChangeRequest(): HasOne
    {
        return $this->hasOne(OrderDurationChangeRequest::class)->latestOfMany();
    }

    /** @return HasOne<Refund, $this> */
    public function refund(): HasOne
    {
        return $this->hasOne(Refund::class);
    }

    /** @return HasMany<OrderProof, $this> */
    public function proofs(): HasMany
    {
        return $this->hasMany(OrderProof::class);
    }

    public function customerProofs(): HasMany
    {
        return $this->hasMany(OrderProof::class)->where('kind', 'customer_work');
    }

    public function partnerProof(): HasOne
    {
        return $this->hasOne(OrderProof::class)->where('kind', 'partner_completion');
    }

    /** @return HasOne<Review, $this> */
    public function review(): HasOne
    {
        return $this->hasOne(Review::class);
    }

    // -------------------------------------------------------------------------
    // Helper status
    // -------------------------------------------------------------------------

    public function isPending(): bool
    {
        return in_array($this->status, ['waiting_payment', 'waiting_confirmation'], true);
    }

    public function isActive(): bool
    {
        return in_array($this->status, [
            'waiting_payment', 'waiting_confirmation', 'on_the_way', 'partner_arrived',
            'waiting_duration_approval', 'in_progress',
        ], true);
    }

    public function isCompleted(): bool
    {
        return $this->status === 'completed';
    }

    public function isCancellableByCustomer(): bool
    {
        return in_array($this->status, ['waiting_payment', 'waiting_confirmation'], true);
    }

    public function needsRefund(): bool
    {
        return $this->payment_method === 'xendit' && $this->payment_status === 'paid';
    }

    /**
     * Apakah order telah selesai dari kedua sisi.
     * Selesai = Customer upload >= 3 foto DAN Mitra konfirmasi.
     */
    public function isBothSidesConfirmed(): bool
    {
        return $this->customer_proofs_uploaded && $this->partner_confirmed;
    }
}
