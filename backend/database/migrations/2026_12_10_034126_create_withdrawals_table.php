<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Penarikan saldo Mitra ke rekening bank / e-wallet.
     * Saldo ditahan via entri debit di partner_ledger saat diajukan.
     * Bila gagal, entri kredit pembalik ditambahkan.
     */
    public function up(): void
    {
        Schema::create('withdrawals', function (Blueprint $table) {
            $table->id();
            $table->string('reference_id', 50)->unique(); // QIW-WD-YYYYMMDD-XXXXX

            $table->foreignId('partner_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('bank_account_id')->nullable()->constrained('partner_bank_accounts')->nullOnDelete();

            // Salinan data rekening saat penarikan (agar tidak hilang bila rekening dihapus)
            $table->string('channel_code', 30);
            $table->string('channel_category', 20);
            $table->string('account_number_last4', 4);
            $table->string('account_holder_name', 100);

            // Nominal
            $table->unsignedInteger('amount');           // nominal yang ditarik
            $table->unsignedInteger('fee')->default(0);  // biaya Xendit (bila ada)
            $table->unsignedInteger('net_amount');       // amount - fee (yang masuk ke rekening)

            // Status
            $table->enum('status', [
                'submitted',   // diajukan, sedang antri
                'processing',  // dikirim ke Xendit, menunggu konfirmasi
                'succeeded',   // berhasil
                'failed',      // gagal, saldo dikembalikan
            ])->default('submitted');

            $table->string('failure_reason', 500)->nullable();

            // Xendit disbursement
            $table->string('xendit_disbursement_id')->nullable();
            $table->string('xendit_idempotency_key', 100)->unique();
            $table->json('xendit_response')->nullable(); // respons mentah (tanpa secret)

            // Kunci idempotensi klik ganda
            $table->string('idempotency_key', 100)->unique();

            $table->timestamp('processed_at')->nullable();
            $table->timestamps();

            $table->index(['partner_id', 'status']);
            $table->index('xendit_disbursement_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('withdrawals');
    }
};
