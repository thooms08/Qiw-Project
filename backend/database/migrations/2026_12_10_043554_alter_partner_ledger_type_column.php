<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Ubah kolom `type` di `partner_ledger` dari ENUM ke VARCHAR(50)
     * agar mendukung tipe-tipe baru: commission, refund, adjustment,
     * withdrawal_hold, withdrawal_reversal, withdrawal, cash_commission_owed.
     */
    public function up(): void
    {
        Schema::table('partner_ledger', function (Blueprint $table) {
            $table->string('type', 50)->change();
        });
    }

    public function down(): void
    {
        Schema::table('partner_ledger', function (Blueprint $table) {
            $table->enum('type', [
                'dp_net_credit', 'cash_commission', 'manual_adjustment',
            ])->change();
        });
    }
};
