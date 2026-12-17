<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Order / pesanan layanan.
     * Semua nominal Rupiah disimpan sebagai integer.
     * Kode order tidak berurutan (UUID pendek / nanoid).
     */
    public function up(): void
    {
        Schema::create('orders', function (Blueprint $table) {
            $table->id();
            $table->string('code', 20)->unique(); // kode order unik, bukan id berurutan
            $table->foreignId('customer_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('partner_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('service_id')->constrained('services')->restrictOnDelete();

            // Snapshot tarif (tidak berubah walau Mitra mengubah harga)
            $table->string('service_title', 200);
            $table->unsignedInteger('price_amount');     // tarif dasar (snapshot)
            $table->enum('price_unit', ['minute', 'hour', 'day']);
            $table->unsignedInteger('duration');         // jumlah satuan
            $table->unsignedInteger('subtotal');         // price_amount * duration (Rp)
            $table->unsignedInteger('total');            // subtotal (saat ini sama, bisa bertambah add-on nanti)

            // Pembayaran
            $table->enum('payment_method', ['cash', 'xendit']);
            $table->unsignedInteger('dp_amount')->default(0);     // 40% dari total, 0 untuk cash
            $table->unsignedInteger('remaining_amount');           // sisa yang dibayar tunai ke Mitra
            $table->unsignedTinyInteger('commission_rate');        // snapshot komisi % saat order dibuat
            $table->unsignedInteger('commission_amount');          // nilai komisi (Rp)
            $table->unsignedInteger('partner_net_amount');         // pemasukan bersih Mitra

            // Status mesin
            $table->enum('status', [
                'waiting_payment',    // menunggu DP dibayar (xendit)
                'waiting_confirmation', // menunggu Mitra terima (cash langsung / setelah DP paid)
                'on_the_way',         // Mitra berangkat
                'partner_arrived',    // Mitra tiba dan menunggu Customer
                'waiting_duration_approval', // menunggu keputusan Customer atas biaya tambahan
                'in_progress',        // Mitra mulai kerja
                'pending_customer_confirm',
                'completed',          // selesai kedua pihak konfirmasi
                'cancelled',          // dibatalkan Customer atau Mitra dengan kendala
                'rejected',           // ditolak Mitra
                'expired',            // kedaluwarsa (payment / response timeout)
                'refunded',
            ])->default('waiting_payment');

            $table->enum('payment_status', [
                'pending',
                'paid',
                'refunded',
                'refund_pending',    // menunggu proses refund
                'refund_manual',     // channel tidak mendukung auto-refund
            ])->default('pending');

            // Jadwal
            $table->enum('schedule_type', ['asap', 'scheduled'])->default('asap');
            $table->dateTime('scheduled_at')->nullable();

            // Alamat lokasi pekerjaan (Customer memberikan saat order)
            $table->string('location_province_code', 10)->nullable();
            $table->string('location_province_name', 100)->nullable();
            $table->string('location_regency_code', 10)->nullable();
            $table->string('location_regency_name', 100)->nullable();
            $table->string('location_district_code', 20)->nullable();
            $table->string('location_district_name', 100)->nullable();
            $table->string('location_village_code', 20)->nullable();
            $table->string('location_village_name', 100)->nullable();
            $table->string('location_address_detail', 500)->nullable();
            $table->string('location_landmark', 255)->nullable(); // patokan
            $table->text('location_notes')->nullable();           // catatan untuk Mitra
            $table->decimal('location_latitude', 10, 7)->nullable();
            $table->decimal('location_longitude', 10, 7)->nullable();

            // Syarat & Ketentuan
            $table->string('tos_version', 20)->nullable();
            $table->timestamp('tos_agreed_at')->nullable();

            // Pembatalan / penolakan
            $table->string('cancel_reason_code', 50)->nullable();
            $table->text('cancel_reason_text')->nullable();
            $table->foreignId('cancelled_by')->nullable()->constrained('users')->nullOnDelete();

            // Koordinat Mitra saat mulai kerja (untuk peninjauan admin)
            $table->decimal('partner_start_latitude', 10, 7)->nullable();
            $table->decimal('partner_start_longitude', 10, 7)->nullable();
            $table->boolean('flagged_for_review')->default(false);

            // Penanda selesai
            $table->boolean('customer_proofs_uploaded')->default(false);
            $table->boolean('partner_confirmed')->default(false);
            $table->boolean('settlement_done')->default(false); // ledger sudah diisi

            // Batas waktu
            $table->timestamp('partner_response_deadline')->nullable();
            $table->timestamp('payment_deadline')->nullable();
            $table->timestamp('customer_proof_deadline')->nullable();

            $table->timestamps();

            $table->index(['customer_id', 'status', 'created_at']);
            $table->index(['partner_id', 'status', 'created_at']);
            $table->index(['status', 'partner_response_deadline']);
            $table->index(['status', 'payment_deadline']);
            $table->index(['payment_status', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('orders');
    }
};
