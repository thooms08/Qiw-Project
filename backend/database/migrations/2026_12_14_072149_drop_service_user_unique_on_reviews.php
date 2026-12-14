<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Hapus UNIQUE(service_id, user_id) pada reviews.
 * Aturan yang benar: satu ulasan per pesanan (UNIQUE(order_id) sudah ada).
 * Constraint lama membuat error "Duplicate entry" saat Customer mengulas
 * layanan yang sama dari pesanan kedua yang berbeda.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('reviews', function (Blueprint $table) {
            $table->dropUnique('reviews_service_id_user_id_unique');
        });

        // Index biasa untuk query per layanan tetap efisien
        Schema::table('reviews', function (Blueprint $table) {
            $table->index(['service_id', 'user_id'], 'reviews_service_user');
        });
    }

    public function down(): void
    {
        Schema::table('reviews', function (Blueprint $table) {
            $table->dropIndex('reviews_service_user');
        });
        Schema::table('reviews', function (Blueprint $table) {
            $table->unique(['service_id', 'user_id'], 'reviews_service_id_user_id_unique');
        });
    }
};
