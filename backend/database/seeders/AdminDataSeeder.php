<?php

namespace Database\Seeders;

use App\Models\Order;
use App\Models\Refund;
use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * Data dummy tambahan untuk panel Admin:
 * - Satu Customer tersuspend
 * - Satu Mitra tersuspend
 * - Refund manual yang menunggu tindakan Admin
 * Idempoten: tidak duplikat bila dijalankan ulang.
 */
class AdminDataSeeder extends Seeder
{
    public function run(): void
    {
        // Tangguhkan satu Customer sebagai contoh
        User::where('email', 'ratna@qiw.test')->update([
            'is_suspended' => true,
            'suspension_reason' => 'Pelanggaran kebijakan penggunaan layanan (data uji).',
            'suspended_at' => now()->subDays(2),
        ]);

        // Tandai satu order lama sebagai perlu refund manual (bila ada order yang cancelled)
        $cancelledOrder = Order::where('status', 'cancelled')
            ->whereHas('payments', fn ($q) => $q->where('status', 'paid'))
            ->whereDoesntHave('refund')
            ->first();

        if ($cancelledOrder) {
            $payment = $cancelledOrder->payments()->where('status', 'paid')->first();
            if ($payment) {
                Refund::firstOrCreate(
                    ['order_id' => $cancelledOrder->id],
                    [
                        'payment_id' => $payment->id,
                        'idempotency_key' => 'seed-manual-refund-'.$cancelledOrder->id,
                        'amount' => $cancelledOrder->dp_amount > 0 ? $cancelledOrder->dp_amount : 72000,
                        'reason' => 'Pembatalan pesanan — refund manual diperlukan karena channel tidak mendukung refund otomatis.',
                        'status' => 'manual',
                    ]
                );
            }
        }
    }
}
