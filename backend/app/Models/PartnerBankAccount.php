<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Crypt;

/**
 * Rekening bank / e-wallet Mitra untuk penarikan saldo.
 * Nomor rekening disimpan terenkripsi; hanya 4 digit terakhir untuk tampilan.
 */
#[Fillable([
    'user_id',
    'channel_code',
    'channel_category',
    'account_number_encrypted',
    'account_number_last4',
    'account_holder_name',
    'name_mismatch_flagged',
    'is_default',
])]
class PartnerBankAccount extends Model
{
    protected function casts(): array
    {
        return [
            'name_mismatch_flagged' => 'boolean',
            'is_default' => 'boolean',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function partner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /** Enkripsi nomor rekening. */
    public static function encryptAccountNumber(string $number): string
    {
        return Crypt::encryptString($number);
    }

    /** Dekripsi nomor rekening (hanya untuk proses internal, jangan tampilkan). */
    public function decryptAccountNumber(): ?string
    {
        try {
            return Crypt::decryptString($this->account_number_encrypted);
        } catch (\Throwable) {
            return null;
        }
    }

    /**
     * Representasi aman untuk tampilan publik.
     *
     * @return array{id: int, channel_code: string, channel_category: string, account_number_masked: string, account_holder_name: string, is_default: bool, name_mismatch_flagged: bool}
     */
    public function toSafeArray(): array
    {
        return [
            'id' => $this->id,
            'channel_code' => $this->channel_code,
            'channel_category' => $this->channel_category,
            'account_number_masked' => '****' . $this->account_number_last4,
            'account_holder_name' => $this->account_holder_name,
            'is_default' => $this->is_default,
            'name_mismatch_flagged' => $this->name_mismatch_flagged,
        ];
    }
}
