<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Tambah kolom lokasi/alamat untuk Customer di tabel users.
     * Kolom ini diisi lewat halaman profil Customer, lalu disalin sebagai
     * snapshot ke tabel orders saat order dibuat agar order lama tidak
     * berubah bila profil diperbarui.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('location_province_code', 10)->nullable()->after('photo_path');
            $table->string('location_province_name', 100)->nullable()->after('location_province_code');
            $table->string('location_regency_code', 10)->nullable()->after('location_province_name');
            $table->string('location_regency_name', 100)->nullable()->after('location_regency_code');
            $table->string('location_district_code', 20)->nullable()->after('location_regency_name');
            $table->string('location_district_name', 100)->nullable()->after('location_district_code');
            $table->string('location_village_code', 20)->nullable()->after('location_district_name');
            $table->string('location_village_name', 100)->nullable()->after('location_village_code');
            $table->string('location_address_detail', 500)->nullable()->after('location_village_name');
            $table->string('location_landmark', 255)->nullable()->after('location_address_detail');
            $table->decimal('location_latitude', 10, 7)->nullable()->after('location_landmark');
            $table->decimal('location_longitude', 10, 7)->nullable()->after('location_latitude');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn([
                'location_province_code', 'location_province_name',
                'location_regency_code', 'location_regency_name',
                'location_district_code', 'location_district_name',
                'location_village_code', 'location_village_name',
                'location_address_detail', 'location_landmark',
                'location_latitude', 'location_longitude',
            ]);
        });
    }
};
