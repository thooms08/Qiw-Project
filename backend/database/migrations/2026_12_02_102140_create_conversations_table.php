<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Percakapan antara satu Customer dan satu Mitra.
     * Satu pasangan customer_id + partner_id hanya boleh punya satu percakapan
     * (unique constraint). UUID dipakai sebagai pengenal publik agar tidak bisa
     * ditebak dari id berurutan.
     */
    public function up(): void
    {
        Schema::create('conversations', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();

            $table->foreignId('customer_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('partner_id')->constrained('users')->cascadeOnDelete();

            // Referensi layanan asal (dari halaman detail katalog), boleh null
            $table->foreignId('service_id')->nullable()->constrained('services')->nullOnDelete();

            // Ringkasan cepat tanpa JOIN untuk daftar percakapan
            $table->string('last_message_preview')->nullable();
            $table->enum('last_message_type', ['text', 'image'])->default('text');
            $table->timestamp('last_message_at')->nullable()->index();

            $table->unsignedSmallInteger('customer_unread')->default(0);
            $table->unsignedSmallInteger('partner_unread')->default(0);

            $table->timestamps();

            // Satu pasangan customer-partner = satu percakapan
            $table->unique(['customer_id', 'partner_id']);

            $table->index(['customer_id', 'last_message_at']);
            $table->index(['partner_id', 'last_message_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('conversations');
    }
};
