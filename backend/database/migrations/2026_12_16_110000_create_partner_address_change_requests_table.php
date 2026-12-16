<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Pengajuan ubah alamat domisili Mitra dengan persetujuan Admin (Butir 8).
     * Alamat KTP tetap terkunci; alamat domisili lama tetap aktif sampai Admin menyetujui.
     */
    public function up(): void
    {
        Schema::create('partner_address_change_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();

            // Snapshot alamat domisili lama saat pengajuan dibuat
            $table->string('old_province_code', 10)->nullable();
            $table->string('old_province_name', 100)->nullable();
            $table->string('old_regency_code', 10)->nullable();
            $table->string('old_regency_name', 100)->nullable();
            $table->string('old_district_code', 20)->nullable();
            $table->string('old_district_name', 100)->nullable();
            $table->string('old_village_code', 20)->nullable();
            $table->string('old_village_name', 100)->nullable();
            $table->string('old_address_detail', 255)->nullable();
            $table->string('old_postal_code', 10)->nullable();
            $table->decimal('old_latitude', 10, 7)->nullable();
            $table->decimal('old_longitude', 10, 7)->nullable();

            // Alamat domisili baru yang diajukan Mitra
            $table->string('new_province_code', 10);
            $table->string('new_province_name', 100);
            $table->string('new_regency_code', 10);
            $table->string('new_regency_name', 100);
            $table->string('new_district_code', 20)->nullable();
            $table->string('new_district_name', 100)->nullable();
            $table->string('new_village_code', 20)->nullable();
            $table->string('new_village_name', 100)->nullable();
            $table->string('new_address_detail', 255);
            $table->string('new_postal_code', 10)->nullable();
            $table->decimal('new_latitude', 10, 7);
            $table->decimal('new_longitude', 10, 7);

            $table->string('status', 20)->default('pending'); // pending|approved|rejected|cancelled
            $table->text('rejection_reason')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'status']);
            $table->index('status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('partner_address_change_requests');
    }
};
