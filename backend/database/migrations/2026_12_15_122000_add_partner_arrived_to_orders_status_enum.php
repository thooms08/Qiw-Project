<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Tambah nilai 'partner_arrived' dan 'refunded' ke ENUM status orders.
 * 'partner_arrived' dibutuhkan saat Mitra menekan "Saya Sudah Tiba".
 * 'refunded' dibutuhkan setelah refund selesai diproses.
 */
return new class extends Migration
{
    public function up(): void
    {
        // SQLite (used in tests) does not support MODIFY COLUMN — skip safely.
        if (DB::getDriverName() === 'sqlite') {
            return;
        }

        DB::statement("
            ALTER TABLE orders
            MODIFY COLUMN status ENUM(
                'waiting_payment',
                'waiting_confirmation',
                'on_the_way',
                'partner_arrived',
                'in_progress',
                'pending_customer_confirm',
                'completed',
                'cancelled',
                'rejected',
                'expired',
                'refunded'
            ) NOT NULL DEFAULT 'waiting_payment'
        ");
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'sqlite') {
            return;
        }

        DB::statement("
            ALTER TABLE orders
            MODIFY COLUMN status ENUM(
                'waiting_payment',
                'waiting_confirmation',
                'on_the_way',
                'in_progress',
                'completed',
                'cancelled',
                'rejected',
                'expired'
            ) NOT NULL DEFAULT 'waiting_payment'
        ");
    }
};
