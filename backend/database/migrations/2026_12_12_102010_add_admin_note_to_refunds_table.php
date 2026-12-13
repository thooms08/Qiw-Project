<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Tambah kolom untuk refund manual yang diproses Admin di luar aplikasi.
     * admin_reference: nomor referensi transaksi manual (wajib saat tandai selesai).
     * admin_note: catatan Admin opsional.
     * marked_done_by: ID admin yang menandai selesai.
     * marked_done_at: waktu Admin menandai selesai.
     */
    public function up(): void
    {
        Schema::table('refunds', function (Blueprint $table) {
            $table->string('admin_reference', 200)->nullable()->after('failure_reason');
            $table->text('admin_note')->nullable()->after('admin_reference');
            $table->foreignId('marked_done_by')->nullable()->constrained('users')->nullOnDelete()->after('admin_note');
            $table->timestamp('marked_done_at')->nullable()->after('marked_done_by');
        });
    }

    public function down(): void
    {
        Schema::table('refunds', function (Blueprint $table) {
            $table->dropForeign(['marked_done_by']);
            $table->dropColumn(['admin_reference', 'admin_note', 'marked_done_by', 'marked_done_at']);
        });
    }
};
