<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Alter partner_profiles: tambahkan kolom identitas KTP, domisili, dan data pendukung
     * yang dibutuhkan fitur profil. Tabel sudah ada dari branch sebelumnya.
     */
    public function up(): void
    {
        // Tabel partner_profiles sudah ada dari branch sebelumnya.
        // Tambahkan kolom yang dibutuhkan fitur profil bila belum ada.
        Schema::table('partner_profiles', function (Blueprint $table) {
            if (! Schema::hasColumn('partner_profiles', 'legal_name')) {
                $table->string('legal_name', 100)->nullable()->after('user_id');
            }
            if (! Schema::hasColumn('partner_profiles', 'birth_place')) {
                $table->string('birth_place', 60)->nullable();
            }
            if (! Schema::hasColumn('partner_profiles', 'birth_date')) {
                $table->date('birth_date')->nullable();
            }
            if (! Schema::hasColumn('partner_profiles', 'gender')) {
                $table->enum('gender', ['L', 'P'])->nullable();
            }
            if (! Schema::hasColumn('partner_profiles', 'nik_encrypted')) {
                $table->text('nik_encrypted')->nullable();
            }
            if (! Schema::hasColumn('partner_profiles', 'nik_hash')) {
                $table->string('nik_hash', 64)->nullable()->unique();
            }
            if (! Schema::hasColumn('partner_profiles', 'service_type')) {
                $table->string('service_type', 100)->nullable();
            }
            if (! Schema::hasColumn('partner_profiles', 'service_category')) {
                $table->string('service_category', 100)->nullable();
            }
            if (! Schema::hasColumn('partner_profiles', 'service_category_risk')) {
                $table->string('service_category_risk', 20)->nullable();
            }
            if (! Schema::hasColumn('partner_profiles', 'ktp_province_code')) {
                $table->string('ktp_province_code', 10)->nullable();
                $table->string('ktp_province_name', 100)->nullable();
                $table->string('ktp_regency_code', 10)->nullable();
                $table->string('ktp_regency_name', 100)->nullable();
                $table->string('ktp_district_code', 20)->nullable();
                $table->string('ktp_district_name', 100)->nullable();
                $table->string('ktp_village_code', 20)->nullable();
                $table->string('ktp_village_name', 100)->nullable();
                $table->string('ktp_address_detail', 255)->nullable();
                $table->string('ktp_postal_code', 10)->nullable();
            }
            if (! Schema::hasColumn('partner_profiles', 'domicile_same_as_ktp')) {
                $table->boolean('domicile_same_as_ktp')->default(true);
                $table->string('domicile_province_code', 10)->nullable();
                $table->string('domicile_province_name', 100)->nullable();
                $table->string('domicile_regency_code', 10)->nullable();
                $table->string('domicile_regency_name', 100)->nullable();
                $table->string('domicile_district_code', 20)->nullable();
                $table->string('domicile_district_name', 100)->nullable();
                $table->string('domicile_village_code', 20)->nullable();
                $table->string('domicile_village_name', 100)->nullable();
                $table->string('domicile_address_detail', 255)->nullable();
                $table->string('domicile_postal_code', 10)->nullable();
            }
            if (! Schema::hasColumn('partner_profiles', 'rejection_reason')) {
                $table->text('rejection_reason')->nullable();
            }
            if (! Schema::hasColumn('partner_profiles', 'physical_answers')) {
                $table->json('physical_answers')->nullable();
            }
            if (! Schema::hasColumn('partner_profiles', 'ktp_photo_path')) {
                $table->string('ktp_photo_path')->nullable();
                $table->string('selfie_photo_path')->nullable();
            }
        });

        // Tambahkan nilai 'draft' ke enum verification_status jika belum ada (khusus MySQL/MariaDB)
        if (in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)) {
            $enumValues = DB::select("
                SELECT COLUMN_TYPE FROM information_schema.COLUMNS
                WHERE TABLE_SCHEMA = DATABASE()
                  AND TABLE_NAME = 'partner_profiles'
                  AND COLUMN_NAME = 'verification_status'
            ");
            if ($enumValues && ! str_contains($enumValues[0]->COLUMN_TYPE, 'draft')) {
                DB::statement("ALTER TABLE partner_profiles MODIFY COLUMN verification_status ENUM('verified','pending','rejected','draft') NOT NULL DEFAULT 'pending'");
            }
        }
    }

    public function down(): void
    {
        $cols = [
            'legal_name', 'birth_place', 'birth_date', 'gender', 'nik_encrypted', 'nik_hash',
            'service_type', 'service_category', 'service_category_risk',
            'ktp_province_code', 'ktp_province_name', 'ktp_regency_code', 'ktp_regency_name',
            'ktp_district_code', 'ktp_district_name', 'ktp_village_code', 'ktp_village_name',
            'ktp_address_detail', 'ktp_postal_code',
            'domicile_same_as_ktp', 'domicile_province_code', 'domicile_province_name',
            'domicile_regency_code', 'domicile_regency_name', 'domicile_district_code',
            'domicile_district_name', 'domicile_village_code', 'domicile_village_name',
            'domicile_address_detail', 'domicile_postal_code',
            'rejection_reason', 'physical_answers', 'ktp_photo_path', 'selfie_photo_path',
        ];
        Schema::table('partner_profiles', function (Blueprint $table) use ($cols) {
            foreach ($cols as $col) {
                if (Schema::hasColumn('partner_profiles', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
