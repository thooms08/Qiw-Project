<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * 1. Foto bukti minimal 3 untuk SEMUA tingkat (kolom categories.min_photos disamakan).
 * 2. Pengaturan perkiraan lama verifikasi admin (rentang hari, teks disusun frontend).
 * 3. Kolom riwayat pengajuan ulang pada partner_registrations:
 *    submission_count (jumlah pengajuan) dan rejection_history (riwayat alasan penolakan).
 */
return new class extends Migration
{
    public function up(): void
    {
        // 1. Minimal 3 foto untuk semua kategori
        DB::table('categories')->update(['min_photos' => 3]);

        // 2. Perkiraan waktu verifikasi (dapat dikonfigurasi, bukan teks tertanam)
        DB::table('app_settings')->insertOrIgnore([
            'key' => 'verification_min_days',
            'value' => '1',
            'description' => 'Perkiraan waktu verifikasi admin paling cepat (hari kerja)',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        DB::table('app_settings')->insertOrIgnore([
            'key' => 'verification_max_days',
            'value' => '3',
            'description' => 'Perkiraan waktu verifikasi admin paling lama (hari kerja)',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        // 3. Riwayat pengajuan ulang
        if (! Schema::hasColumn('partner_registrations', 'submission_count')) {
            Schema::table('partner_registrations', function (Blueprint $table) {
                $table->unsignedTinyInteger('submission_count')->default(1)->after('current_step');
            });
        }
        if (! Schema::hasColumn('partner_registrations', 'rejection_history')) {
            Schema::table('partner_registrations', function (Blueprint $table) {
                $table->json('rejection_history')->nullable()->after('rejection_reason');
            });
        }
    }

    public function down(): void
    {
        DB::table('app_settings')->whereIn('key', ['verification_min_days', 'verification_max_days'])->delete();

        if (Schema::hasColumn('partner_registrations', 'rejection_history')) {
            Schema::table('partner_registrations', function (Blueprint $table) {
                $table->dropColumn('rejection_history');
            });
        }
        if (Schema::hasColumn('partner_registrations', 'submission_count')) {
            Schema::table('partner_registrations', function (Blueprint $table) {
                $table->dropColumn('submission_count');
            });
        }
    }
};
