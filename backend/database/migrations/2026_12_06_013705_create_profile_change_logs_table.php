<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Riwayat perubahan data sensitif pengguna.
     * Password hanya dicatat kejadiannya (changed_field = 'password'), tanpa nilai lama/baru.
     * Data pribadi (email, WhatsApp, NIK) disimpan terenkripsi di old_value/new_value.
     */
    public function up(): void
    {
        Schema::create('profile_change_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('changed_field', 50); // email|phone_whatsapp|username|password|photo|address|physical_data
            $table->text('old_value')->nullable(); // terenkripsi untuk data sensitif
            $table->text('new_value')->nullable(); // terenkripsi untuk data sensitif
            $table->string('ip_address', 45)->nullable();
            $table->timestamps();

            $table->index(['user_id', 'changed_field']);
            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('profile_change_logs');
    }
};
