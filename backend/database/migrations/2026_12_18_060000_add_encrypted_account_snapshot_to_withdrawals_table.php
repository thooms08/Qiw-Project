<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('withdrawals', function (Blueprint $table) {
            $table->text('account_number_encrypted')->nullable()->after('account_number_last4');
        });

        DB::table('withdrawals as w')
            ->join('partner_bank_accounts as a', 'a.id', '=', 'w.bank_account_id')
            ->select('w.id as withdrawal_id', 'a.account_number_encrypted')
            ->whereNotNull('w.bank_account_id')
            ->orderBy('w.id')
            ->chunk(100, function ($withdrawals): void {
                foreach ($withdrawals as $withdrawal) {
                    DB::table('withdrawals')
                        ->where('id', $withdrawal->withdrawal_id)
                        ->update(['account_number_encrypted' => $withdrawal->account_number_encrypted]);
                }
            });
    }

    public function down(): void
    {
        Schema::table('withdrawals', function (Blueprint $table) {
            $table->dropColumn('account_number_encrypted');
        });
    }
};
