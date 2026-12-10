<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Rekening bank / e-wallet Mitra untuk penarikan saldo.
     * Nomor rekening disimpan terenkripsi; hanya 4 digit terakhir untuk tampilan.
     */
    public function up(): void
    {
        Schema::create('partner_bank_accounts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();

            // Jenis saluran pengiriman dana Xendit
            $table->string('channel_code', 30);         // contoh: BCA, MANDIRI, OVO, GOPAY
            $table->string('channel_category', 20);      // 'bank' atau 'ewallet'

            // Nomor rekening (terenkripsi) + 4 digit terakhir untuk tampilan
            $table->text('account_number_encrypted');
            $table->string('account_number_last4', 4);

            // Nama pemilik rekening seperti tercatat di bank
            $table->string('account_holder_name', 100);

            // Tandai ketidaksesuaian nama dengan KTP (untuk peninjauan admin)
            $table->boolean('name_mismatch_flagged')->default(false);

            $table->boolean('is_default')->default(false);
            $table->timestamps();

            $table->index(['user_id', 'is_default']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('partner_bank_accounts');
    }
};
