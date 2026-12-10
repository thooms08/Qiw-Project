<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Pengaturan platform yang dapat dikonfigurasi (komisi, batas waktu, dll).
     * Satu baris per kunci, disimpan sebagai teks (cast di AppSetting model).
     */
    public function up(): void
    {
        Schema::create('app_settings', function (Blueprint $table) {
            $table->id();
            $table->string('key', 100)->unique();
            $table->text('value')->nullable();
            $table->string('description', 255)->nullable();
            $table->timestamps();
        });

        // Nilai awal
        DB::table('app_settings')->insert([
            // Komisi platform (persen). Max harus <= 40 (tidak boleh melebihi DP 40%)
            ['key' => 'commission_rate', 'value' => '10', 'description' => 'Persentase komisi platform dari total biaya order (%)', 'created_at' => now(), 'updated_at' => now()],
            // Batas waktu respons Mitra (menit)
            ['key' => 'partner_response_timeout_minutes', 'value' => '15', 'description' => 'Batas waktu Mitra merespons order masuk (menit)', 'created_at' => now(), 'updated_at' => now()],
            // Batas waktu pembayaran DP (menit, sama dengan invoice Xendit)
            ['key' => 'payment_timeout_minutes', 'value' => '60', 'description' => 'Batas waktu pembayaran DP via Xendit (menit)', 'created_at' => now(), 'updated_at' => now()],
            // Maks order aktif per Customer
            ['key' => 'max_active_orders_per_customer', 'value' => '3', 'description' => 'Jumlah maksimum order aktif (pending/berlangsung) per Customer', 'created_at' => now(), 'updated_at' => now()],
            // Maks pembatalan per hari per Customer
            ['key' => 'max_cancellations_per_day_per_customer', 'value' => '3', 'description' => 'Jumlah maksimum pembatalan order per Customer per hari', 'created_at' => now(), 'updated_at' => now()],
            // Batas waktu unggah foto Customer setelah Mitra konfirmasi selesai (menit)
            ['key' => 'customer_proof_timeout_minutes', 'value' => '60', 'description' => 'Batas waktu Customer mengunggah foto bukti setelah Mitra konfirmasi (menit)', 'created_at' => now(), 'updated_at' => now()],
            // Batas tagihan komisi tunai Mitra sebelum diblokir
            ['key' => 'partner_cash_commission_limit', 'value' => '500000', 'description' => 'Tagihan komisi tunai Mitra (Rp) sebelum order tunai baru diblokir', 'created_at' => now(), 'updated_at' => now()],
            // Faktor jalan untuk perkiraan waktu tiba
            ['key' => 'eta_road_factor', 'value' => '1.3', 'description' => 'Faktor pengali jarak garis lurus ke estimasi jarak jalan (ETA)', 'created_at' => now(), 'updated_at' => now()],
            // Kecepatan rata-rata asumsi (km/jam)
            ['key' => 'eta_avg_speed_kmh', 'value' => '30', 'description' => 'Kecepatan rata-rata asumsi Mitra menuju lokasi (km/jam)', 'created_at' => now(), 'updated_at' => now()],
            // Ambang jarak Mitra saat mulai kerja (meter), untuk tandai peninjauan admin
            ['key' => 'work_start_location_threshold_meters', 'value' => '500', 'description' => 'Jarak maksimum Mitra ke lokasi order saat mulai kerja sebelum ditandai (meter)', 'created_at' => now(), 'updated_at' => now()],
            // Versi Syarat & Ketentuan aktif
            ['key' => 'tos_version', 'value' => '1.0', 'description' => 'Versi aktif Syarat dan Ketentuan platform', 'created_at' => now(), 'updated_at' => now()],
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('app_settings');
    }
};
