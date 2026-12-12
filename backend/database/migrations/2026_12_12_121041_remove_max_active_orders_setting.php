<?php

use Illuminate\Database\Migrations\Migration;

/**
 * Hapus pengaturan max_active_orders_per_customer dari app_settings secara permanen.
 * Batas pesanan aktif per Customer dihapus sepenuhnya — Customer dapat memesan bebas.
 * Saklar business_restrictions_enabled tetap ada hanya untuk batas pembatalan harian.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::table('app_settings')->where('key', 'max_active_orders_per_customer')->delete();
    }

    public function down(): void
    {
        // Tidak dikembalikan — dihapus permanen
    }
};
