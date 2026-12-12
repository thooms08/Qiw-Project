<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Kolom pendukung fitur partner_arrived:
     * - partner_arrived_at: waktu Mitra menekan "Saya Sudah Tiba"
     * - arrived_latitude/longitude: koordinat Mitra saat tiba
     * - arrived_distance_meters: jarak Mitra ke lokasi order saat tiba
     * - customer_at_location: true setelah Customer menekan "Saya sudah di lokasi"
     * - customer_absent_claimed_at: waktu Mitra mengajukan klaim Customer tidak ada
     * - waiting_timeout_at: waktu hitung mundur tunggu habis (partner_arrived_at + wait_minutes)
     * - no_show_cancelled_at: waktu pembatalan otomatis jika tidak ada tindakan
     */
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->timestamp('partner_arrived_at')->nullable()->after('eta_arrival_at');
            $table->decimal('arrived_latitude', 10, 7)->nullable()->after('partner_arrived_at');
            $table->decimal('arrived_longitude', 10, 7)->nullable()->after('arrived_latitude');
            $table->integer('arrived_distance_meters')->nullable()->after('arrived_longitude');
            $table->boolean('customer_at_location')->default(false)->after('arrived_distance_meters');
            $table->timestamp('waiting_timeout_at')->nullable()->after('customer_at_location');
            $table->timestamp('customer_absent_claimed_at')->nullable()->after('waiting_timeout_at');
            $table->timestamp('no_show_auto_cancelled_at')->nullable()->after('customer_absent_claimed_at');
        });

        // Tambah pengaturan baru untuk fitur ini
        $settings = [
            [
                'key' => 'partner_arrival_radius_meters',
                'value' => '200',
                'description' => 'Radius maksimum Mitra dari lokasi order untuk menekan "Saya Sudah Tiba" (meter)',
            ],
            [
                'key' => 'customer_wait_minutes',
                'value' => '15',
                'description' => 'Waktu tunggu Customer setelah Mitra tiba (menit) sebelum klaim "Customer tidak ada" aktif',
            ],
            [
                'key' => 'compensation_percent_of_dp',
                'value' => '50',
                'description' => 'Persentase DP yang dikompensasi ke saldo Mitra bila Customer tidak ada di lokasi (%)',
            ],
            [
                'key' => 'no_show_auto_cancel_minutes',
                'value' => '60',
                'description' => 'Waktu tambahan setelah hitung mundur habis sebelum order dibatalkan otomatis tanpa kompensasi (menit)',
            ],
        ];

        foreach ($settings as $s) {
            DB::table('app_settings')->insertOrIgnore(array_merge($s, [
                'created_at' => now(),
                'updated_at' => now(),
            ]));
        }
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn([
                'partner_arrived_at', 'arrived_latitude', 'arrived_longitude',
                'arrived_distance_meters', 'customer_at_location', 'waiting_timeout_at',
                'customer_absent_claimed_at', 'no_show_auto_cancelled_at',
            ]);
        });

        DB::table('app_settings')->whereIn('key', [
            'partner_arrival_radius_meters',
            'customer_wait_minutes',
            'compensation_percent_of_dp',
            'no_show_auto_cancel_minutes',
        ])->delete();
    }
};
