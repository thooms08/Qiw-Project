<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE withdrawals MODIFY status ENUM('submitted', 'processing', 'succeeded', 'failed', 'rejected') NOT NULL DEFAULT 'submitted'");
        }

        Schema::table('withdrawals', function (Blueprint $table) {
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
        });
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'mysql') {
            DB::table('withdrawals')->where('status', 'rejected')->update(['status' => 'failed']);
        }

        Schema::table('withdrawals', function (Blueprint $table) {
            $table->dropConstrainedForeignId('reviewed_by');
            $table->dropColumn('reviewed_at');
        });

        if (DB::getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE withdrawals MODIFY status ENUM('submitted', 'processing', 'succeeded', 'failed') NOT NULL DEFAULT 'submitted'");
        }
    }
};
