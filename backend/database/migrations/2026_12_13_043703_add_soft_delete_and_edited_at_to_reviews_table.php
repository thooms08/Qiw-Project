<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Tambah kolom ke reviews:
 * - deleted_at  : soft delete — ulasan yang dihapus tidak tampil dan tidak dihitung rating
 * - edited_at   : tandai ulasan yang sudah diedit
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('reviews', function (Blueprint $table) {
            $table->timestamp('edited_at')->nullable()->after('comment');
            $table->softDeletes()->after('edited_at');
        });

        // Index untuk query efisien: rating hanya dihitung dari ulasan aktif (deleted_at IS NULL)
        Schema::table('reviews', function (Blueprint $table) {
            $table->index(['service_id', 'deleted_at'], 'reviews_service_active');
        });
    }

    public function down(): void
    {
        Schema::table('reviews', function (Blueprint $table) {
            $table->dropIndex('reviews_service_active');
            $table->dropSoftDeletes();
            $table->dropColumn('edited_at');
        });
    }
};
