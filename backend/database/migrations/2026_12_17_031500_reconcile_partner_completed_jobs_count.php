<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Reconcile cached partner statistics with completed orders already on record.
     */
    public function up(): void
    {
        DB::table('partner_profiles')->update([
            'completed_jobs' => DB::table('orders')
                ->selectRaw('COUNT(*)')
                ->whereColumn('orders.partner_id', 'partner_profiles.user_id')
                ->where('orders.status', 'completed'),
        ]);
    }

    public function down(): void
    {
        // The previous cached values cannot be reconstructed.
    }
};
