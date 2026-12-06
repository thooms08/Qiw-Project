<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Bukti dan sertifikasi tambahan Mitra (setelah proses register selesai).
     * Setiap bukti punya status peninjauan admin sendiri.
     * kind: proof_photo | proof_video | certificate
     * review_status: pending | approved | rejected
     */
    public function up(): void
    {
        Schema::create('additional_proofs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();

            $table->enum('kind', ['proof_photo', 'proof_video', 'certificate']);
            $table->string('path');                           // jalur relatif storage privat
            $table->string('title', 150)->nullable();         // judul/keterangan dari Mitra
            $table->string('mime', 100);
            $table->unsignedBigInteger('size');               // byte
            $table->unsignedInteger('duration_seconds')->nullable(); // video

            $table->enum('review_status', ['pending', 'approved', 'rejected'])->default('pending');
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->text('rejection_reason')->nullable();

            $table->timestamps();

            $table->index(['user_id', 'kind']);
            $table->index(['user_id', 'review_status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('additional_proofs');
    }
};
