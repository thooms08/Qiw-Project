<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Kolom untuk login Google (khusus Customer).
     * - google_id    : ID akun Google (sub), unik
     * - google_email : email Google yang terhubung
     * - has_password : false untuk akun yang dibuat lewat Google dan belum membuat password
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('google_id', 60)->nullable()->unique()->after('email');
            $table->string('google_email', 150)->nullable()->after('google_id');
            $table->boolean('has_password')->default(true)->after('google_email');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropUnique(['google_id']);
            $table->dropColumn(['google_id', 'google_email', 'has_password']);
        });
    }
};
