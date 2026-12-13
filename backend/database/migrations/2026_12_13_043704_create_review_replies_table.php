<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Balasan Mitra terhadap ulasan Customer.
 * - Satu balasan per ulasan (unique review_id).
 * - Mitra hanya membalas ulasan yang ditujukan ke layanannya.
 * - Soft delete agar riwayat dapat ditelusuri.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('review_replies', function (Blueprint $table) {
            $table->id();
            $table->foreignId('review_id')->constrained()->cascadeOnDelete();
            $table->foreignId('partner_id')->constrained('users')->restrictOnDelete();
            $table->text('reply');
            $table->timestamp('edited_at')->nullable();
            $table->softDeletes();
            $table->timestamps();

            // Satu ulasan hanya boleh satu balasan
            $table->unique('review_id');

            $table->index(['partner_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('review_replies');
    }
};
