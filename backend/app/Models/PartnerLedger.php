<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Buku besar saldo Mitra. Entri tidak pernah diubah/dihapus.
 * Saldo = SUM(amount) dimana partner_id = X.
 */
#[Fillable(['partner_id', 'order_id', 'type', 'amount', 'description', 'idempotency_key'])]
class PartnerLedger extends Model
{
    protected $table = 'partner_ledger';

    protected function casts(): array
    {
        return ['amount' => 'integer'];
    }

    /** @return BelongsTo<User, $this> */
    public function partner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'partner_id');
    }

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    /**
     * Hitung saldo Mitra dari buku besar.
     */
    public static function balanceOf(int $partnerId): int
    {
        return (int) static::where('partner_id', $partnerId)->sum('amount');
    }

    /**
     * Tambah entri ledger (idempoten via idempotency_key).
     * Melempar exception bila kunci duplikat (sudah diproses).
     */
    public static function addEntry(
        int $partnerId,
        ?int $orderId,
        string $type,
        int $amount,
        string $description,
        string $idempotencyKey,
    ): self {
        return static::create([
            'partner_id' => $partnerId,
            'order_id' => $orderId,
            'type' => $type,
            'amount' => $amount,
            'description' => $description,
            'idempotency_key' => $idempotencyKey,
        ]);
    }
}
