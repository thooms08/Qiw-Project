<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Foto bukti pelaksanaan layanan.
     * kind: 'customer_work' (3+ foto oleh Customer saat Mitra bekerja)
     *       'partner_completion' (1 foto Mitra foto Customer saat konfirmasi selesai)
     */
    public function up(): void
    {
        Schema::create('order_proofs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('uploaded_by')->constrained('users')->cascadeOnDelete();
            $table->enum('kind', ['customer_work', 'partner_completion']);

            $table->string('path');           // jalur relatif storage privat
            $table->string('mime', 100);
            $table->unsignedBigInteger('size');
            $table->decimal('latitude', 10, 7)->nullable();  // koordinat saat ambil foto
            $table->decimal('longitude', 10, 7)->nullable();

            $table->timestamps();

            $table->index(['order_id', 'kind']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_proofs');
    }
};
