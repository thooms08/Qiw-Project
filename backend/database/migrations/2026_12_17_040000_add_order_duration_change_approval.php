<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('order_duration_change_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('partner_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('customer_id')->constrained('users')->cascadeOnDelete();
            $table->unsignedInteger('extra_duration');
            $table->unsignedInteger('extra_amount');
            $table->unsignedInteger('proposed_total');
            $table->unsignedInteger('proposed_remaining_amount');
            $table->string('status', 20)->default('pending');
            $table->timestamp('expires_at');
            $table->timestamp('responded_at')->nullable();
            $table->timestamps();
            $table->index(['order_id', 'status']);
        });

        if (DB::getDriverName() !== 'sqlite') {
            DB::statement("
                ALTER TABLE orders
                MODIFY COLUMN status ENUM(
                    'waiting_payment',
                    'waiting_confirmation',
                    'on_the_way',
                    'partner_arrived',
                    'waiting_duration_approval',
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
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'sqlite') {
            DB::table('orders')
                ->where('status', 'waiting_duration_approval')
                ->update(['status' => 'partner_arrived']);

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

        Schema::dropIfExists('order_duration_change_requests');
    }
};
