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
            DB::statement("ALTER TABLE refunds MODIFY status ENUM('pending', 'processing', 'succeeded', 'failed', 'manual', 'rejected') NOT NULL DEFAULT 'pending'");
        }

        Schema::table('refunds', function (Blueprint $table) {
            $table->string('rejection_reason', 500)->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
        });
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'mysql') {
            DB::table('refunds')->where('status', 'rejected')->update(['status' => 'failed']);
        }

        Schema::table('refunds', function (Blueprint $table) {
            $table->dropConstrainedForeignId('reviewed_by');
            $table->dropColumn(['rejection_reason', 'reviewed_at']);
        });

        if (DB::getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE refunds MODIFY status ENUM('pending', 'processing', 'succeeded', 'failed', 'manual') NOT NULL DEFAULT 'pending'");
        }
    }
};
