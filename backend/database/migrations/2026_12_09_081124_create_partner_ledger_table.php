<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Buku besar saldo Mitra. Entri tidak pernah diubah/dihapus.
     * Saldo dihitung dari SUM(amount) per Mitra.
     *
     * type:
     * - dp_net_credit    : kredit DP setelah komisi (order Xendit selesai)
     * - cash_commission  : komisi dari order tunai (nilai negatif / kewajiban)
     * - manual_adjustment: koreksi admin (nilai positif atau negatif)
     */
    public function up(): void
    {
        Schema::create('partner_ledger', function (Blueprint $table) {
            $table->id();
            $table->foreignId('partner_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('order_id')->nullable()->constrained()->nullOnDelete();

            $table->enum('type', [
                'dp_net_credit',
                'cash_commission',
                'manual_adjustment',
            ]);

            $table->integer('amount');           // positif = masuk, negatif = keluar/kewajiban
            $table->string('description', 255)->nullable();
            $table->string('idempotency_key', 100)->unique(); // mencegah kredit/debit ganda

            $table->timestamps();

            $table->index(['partner_id', 'created_at']);
            $table->index(['partner_id', 'type']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('partner_ledger');
    }
};
