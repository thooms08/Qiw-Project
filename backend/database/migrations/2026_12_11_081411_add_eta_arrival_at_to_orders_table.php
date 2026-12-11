<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Tambah kolom perkiraan waktu tiba Mitra ke lokasi Customer.
     * Diisi saat Mitra menerima order (accept), berdasarkan koordinat domisili Mitra
     * dan koordinat lokasi order. Null bila koordinat tidak tersedia.
     */
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->timestamp('eta_arrival_at')->nullable()->after('partner_response_deadline');
            $table->unsignedSmallInteger('eta_minutes')->nullable()->after('eta_arrival_at');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn(['eta_arrival_at', 'eta_minutes']);
        });
    }
};
