<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Str;

/**
 * Penarikan saldo Mitra ke rekening bank / e-wallet.
 *
 * @property string $reference_id
 * @property string $status submitted|processing|succeeded|failed|rejected
 */
#[Fillable([
    'reference_id',
    'partner_id',
    'bank_account_id',
    'channel_code',
    'channel_category',
    'account_number_last4',
    'account_number_encrypted',
    'account_holder_name',
    'amount',
    'fee',
    'net_amount',
    'status',
    'failure_reason',
    'xendit_disbursement_id',
    'xendit_idempotency_key',
    'xendit_response',
    'idempotency_key',
    'reviewed_by',
    'reviewed_at',
    'processed_at',
])]
class Withdrawal extends Model
{
    protected function casts(): array
    {
        return [
            'amount' => 'integer',
            'fee' => 'integer',
            'net_amount' => 'integer',
            'xendit_response' => 'array',
            'reviewed_at' => 'datetime',
            'processed_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (self $withdrawal): void {
            if (empty($withdrawal->reference_id)) {
                $withdrawal->reference_id = static::generateReferenceId();
            }
        });
    }

    public static function generateReferenceId(): string
    {
        do {
            $id = 'QIW-WD-' . now()->format('Ymd') . '-' . strtoupper(Str::random(5));
        } while (static::where('reference_id', $id)->exists());

        return $id;
    }

    /** @return BelongsTo<User, $this> */
    public function partner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'partner_id');
    }

    /** @return BelongsTo<PartnerBankAccount, $this> */
    public function bankAccount(): BelongsTo
    {
        return $this->belongsTo(PartnerBankAccount::class, 'bank_account_id');
    }

    /** @return BelongsTo<User, $this> */
    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function isSucceeded(): bool
    {
        return $this->status === 'succeeded';
    }

    public function isFailed(): bool
    {
        return in_array($this->status, ['failed', 'rejected'], true);
    }

    public function isPending(): bool
    {
        return in_array($this->status, ['submitted', 'processing'], true);
    }

    public function decryptAccountNumber(): ?string
    {
        if (! $this->account_number_encrypted) {
            return null;
        }

        try {
            return Crypt::decryptString($this->account_number_encrypted);
        } catch (\Throwable) {
            return null;
        }
    }
}
