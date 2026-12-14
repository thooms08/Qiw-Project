<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Titik koordinat Mitra pada pendaftaran (tombol 'Sesuaikan titik koordinat').
 * Disalin ke partner_profiles saat pendaftaran disetujui admin.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('partner_registrations', function (Blueprint $table) {
            $table->decimal('latitude', 10, 7)->nullable()->after('domicile_postal_code');
            $table->decimal('longitude', 10, 7)->nullable()->after('latitude');
        });
    }

    public function down(): void
    {
        Schema::table('partner_registrations', function (Blueprint $table) {
            $table->dropColumn(['latitude', 'longitude']);
        });
    }
};
