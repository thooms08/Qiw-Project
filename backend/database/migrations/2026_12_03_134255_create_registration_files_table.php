<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Berkas pendaftaran Mitra. Disimpan di storage privat (jalur relatif).
     * kind: ktp | selfie | proof_photo | proof_video | certificate
     */
    public function up(): void
    {
        Schema::create('registration_files', function (Blueprint $table) {
            $table->id();
            $table->foreignId('registration_id')->constrained('partner_registrations')->cascadeOnDelete();
            $table->enum('kind', ['ktp', 'selfie', 'proof_photo', 'proof_video', 'certificate']);

            $table->string('path');                       // jalur relatif storage privat
            $table->string('mime', 100);
            $table->unsignedBigInteger('size');           // byte
            $table->unsignedInteger('duration_seconds')->nullable(); // video

            $table->timestamps();

            $table->index(['registration_id', 'kind']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('registration_files');
    }
};
