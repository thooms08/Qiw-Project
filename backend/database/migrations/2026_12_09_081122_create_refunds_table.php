<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Pengembalian dana per order. Satu order maks satu refund aktif. */
    public function up(): void
    {
        Schema::create('refunds', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('payment_id')->constrained()->cascadeOnDelete();

            $table->string('idempotency_key', 100)->unique(); // mencegah refund ganda

            $table->unsignedInteger('amount');   // nominal refund (Rp)
            $table->string('reason', 100)->nullable();
            $table->enum('status', [
                'pending',
                'processing',
                'succeeded',
                'failed',
                'manual',    // channel tidak mendukung auto-refund
            ])->default('pending');

            $table->string('xendit_refund_id')->nullable();
            $table->string('xendit_reference_id', 100)->nullable();
            $table->text('failure_reason')->nullable();
            $table->json('xendit_response')->nullable();
            $table->timestamp('processed_at')->nullable();

            $table->timestamps();

            $table->unique(['order_id']); // satu refund per order
            $table->index('xendit_refund_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('refunds');
    }
};
