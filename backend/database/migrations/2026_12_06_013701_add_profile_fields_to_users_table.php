<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Tambahkan kolom profil umum ke tabel users:
     * - username: unik, case-insensitive
     * - display_name: nama yang tampil ke pengguna lain
     * - phone_whatsapp: nomor WhatsApp ternormalisasi (kode 62)
     * - photo_path: jalur relatif foto profil di storage privat
     * - username_changed_count: pembatasan frekuensi ubah username
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('username', 30)->nullable()->unique()->after('email');
            $table->string('display_name', 100)->nullable()->after('username');
            $table->string('phone_whatsapp', 20)->nullable()->unique()->after('display_name');
            $table->string('photo_path')->nullable()->after('phone_whatsapp');
            $table->unsignedTinyInteger('username_changed_count')->default(0)->after('photo_path');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['username', 'display_name', 'phone_whatsapp', 'photo_path', 'username_changed_count']);
        });
    }
};
