<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Tambah saklar pembatasan bisnis.
     * Nilai 'false' = nonaktif (mode development).
     * Ubah ke 'true' untuk mengaktifkan kembali di produksi.
     */
    public function up(): void
    {
        DB::table('app_settings')->upsert(
            [
                [
                    'key' => 'business_restrictions_enabled',
                    'value' => 'false',
                    'description' => 'Aktifkan pembatasan bisnis (maks pembatalan harian, maks order aktif). Set ke true di produksi.',
                    'created_at' => now(),
                    'updated_at' => now(),
                ],
            ],
            ['key'],
            ['value', 'description', 'updated_at']
        );
    }

    public function down(): void
    {
        DB::table('app_settings')->where('key', 'business_restrictions_enabled')->delete();
    }
};
