<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Pendaftaran Mitra (wizard).
     * NIK disimpan terenkripsi + hash untuk pengecekan keunikan.
     * Status: draft | pending | approved | rejected.
     */
    public function up(): void
    {
        Schema::create('partner_registrations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->foreignId('service_type_id')->nullable()->constrained()->nullOnDelete();

            $table->enum('status', ['draft', 'pending', 'approved', 'rejected'])->default('draft');

            // Identitas (NIK terenkripsi; hash untuk keunikan)
            $table->text('nik_encrypted');
            $table->string('nik_hash', 64)->unique();
            $table->string('full_name');
            $table->string('birth_place')->nullable();
            $table->date('birth_date')->nullable();
            $table->enum('gender', ['L', 'P'])->nullable();

            // Alamat KTP (kode + nama per tingkat wilayah)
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

            // Alamat domisili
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

            // Jawaban data fisik (JSON: {question_key: value})
            $table->json('physical_answers')->nullable();

            // Langkah terakhir yang tersimpan (resume wizard)
            $table->unsignedTinyInteger('current_step')->default(1);

            // Peninjauan admin (tahap berikutnya)
            $table->timestamp('submitted_at')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->text('rejection_reason')->nullable();

            $table->timestamps();

            $table->index(['status', 'submitted_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('partner_registrations');
    }
};
