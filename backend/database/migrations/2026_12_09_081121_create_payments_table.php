<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Percobaan pembayaran lewat Xendit.
     * Satu order bisa punya beberapa percobaan (gagal, lalu coba lagi).
     * Satu percobaan aktif pada satu waktu.
     */
    public function up(): void
    {
        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();

            $table->string('xendit_invoice_id')->nullable();
            $table->string('xendit_external_id', 100)->unique(); // kode_order + percobaan ke-N
            $table->string('idempotency_key', 100)->unique();    // untuk mencegah duplikat

            $table->unsignedInteger('amount');   // nominal DP dalam Rupiah
            $table->enum('status', ['pending', 'paid', 'expired', 'failed'])->default('pending');
            $table->string('payment_channel', 50)->nullable();   // diisi setelah pembayaran
            $table->string('payment_method_detail', 100)->nullable();
            $table->string('xendit_payment_id')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->string('invoice_url', 500)->nullable();

            // Data webhook mentah (tidak menyimpan secret)
            $table->json('webhook_data')->nullable();
            $table->string('webhook_event_id', 100)->nullable()->unique(); // idempotensi webhook

            $table->timestamps();

            $table->index(['order_id', 'status']);
            $table->index('xendit_invoice_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payments');
    }
};
