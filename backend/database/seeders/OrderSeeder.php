<?php

namespace Database\Seeders;

use App\Models\AppSetting;
use App\Models\Order;
use App\Models\OrderProof;
use App\Models\OrderStatusHistory;
use App\Models\PartnerLedger;
use App\Models\Payment;
use App\Models\Refund;
use App\Models\Service;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/**
 * Seeder order dummy di semua status untuk kedua metode pembayaran.
 * Data tidak memanggil Xendit sungguhan (id Xendit bertanda dummy).
 * Idempoten: hapus order dummy lama lalu buat ulang.
 */
class OrderSeeder extends Seeder
{
    public function run(): void
    {
        $customer = User::where('email', 'customer@qiw.test')->first();
        $customer2 = User::where('email', 'ratna@qiw.test')->first() ?? $customer;

        // Ambil mitra yang sudah terverifikasi
        $partners = User::whereHas('profile', fn ($q) => $q->whereIn('verification_status', ['verified', 'approved']))
            ->where('role', 'partner')
            ->limit(4)
            ->get();

        if (! $customer || $partners->isEmpty()) {
            $this->command?->warn('OrderSeeder: customer atau mitra tidak ditemukan. Pastikan ProfileSeeder sudah dijalankan.');

            return;
        }

        // Hapus order dummy lama
        $dummyPrefixes = ['QIW-SEED-'];
        foreach ($dummyPrefixes as $prefix) {
            $orderIds = Order::where('code', 'like', $prefix.'%')->pluck('id');
            if ($orderIds->isNotEmpty()) {
                OrderStatusHistory::whereIn('order_id', $orderIds)->delete();
                Payment::whereIn('order_id', $orderIds)->delete();
                Refund::whereIn('order_id', $orderIds)->delete();
                OrderProof::whereIn('order_id', $orderIds)->delete();
                PartnerLedger::whereIn('order_id', $orderIds)->delete();
                Order::whereIn('id', $orderIds)->delete();
            }
        }

        $services = Service::published()->whereHas('partner', function ($q) use ($partners) {
            $q->whereIn('id', $partners->pluck('id'));
        })->limit(4)->get();

        if ($services->isEmpty()) {
            $this->command?->warn('OrderSeeder: tidak ada layanan tersedia.');

            return;
        }

        $commRate = AppSetting::getInt('commission_rate', 10);

        $scenarios = [
            // [status, payment_method, payment_status, label]
            ['waiting_payment',    'xendit', 'pending',  'Menunggu pembayaran DP'],
            ['waiting_confirmation', 'cash',  'pending',  'Menunggu konfirmasi Mitra (tunai)'],
            ['waiting_confirmation', 'xendit', 'paid',     'Menunggu konfirmasi Mitra (DP terbayar)'],
            ['on_the_way',         'xendit', 'paid',     'Mitra dalam perjalanan'],
            ['in_progress',        'cash',   'pending',  'Mitra sedang bekerja (tunai)'],
            ['in_progress',        'xendit', 'paid',     'Mitra sedang bekerja (DP terbayar)'],
            ['completed',          'xendit', 'paid',     'Selesai (Xendit)'],
            ['completed',          'cash',   'pending',  'Selesai (tunai)'],
            ['cancelled',          'xendit', 'refunded', 'Dibatalkan Customer (refund selesai)'],
            ['cancelled',          'cash',   'pending',  'Dibatalkan Mitra'],
            ['rejected',           'xendit', 'refunded', 'Ditolak Mitra'],
            ['expired',            'xendit', 'refunded', 'Kedaluwarsa (refund selesai)'],
        ];

        foreach ($scenarios as $index => [$status, $method, $payStatus, $label]) {
            $service = $services[$index % $services->count()];
            $partner = $partners->firstWhere('id', $service->user_id) ?? $partners->first();
            $customerUser = $index % 3 === 0 ? $customer2 : $customer;

            if ($customerUser->id === $partner->id) {
                $customerUser = $customer;
            }

            $duration = [1, 2, 3, 60, 120, 240][array_rand([1, 2, 3, 60, 120, 240])];
            $unit = $service->price_unit;
            $rates = $service->priceRates();
            $total = (int) ceil($rates[$unit] * $duration);
            $dpAmount = $method === 'xendit' ? (int) floor($total * 0.4) : 0;
            $remaining = $total - $dpAmount;
            $commAmount = (int) round($total * $commRate / 100);
            $partnerNet = $method === 'xendit' ? $dpAmount - $commAmount : $total - $commAmount;

            $code = 'QIW-SEED-'.str_pad((string) ($index + 1), 3, '0', STR_PAD_LEFT);

            $order = Order::create([
                'code' => $code,
                'customer_id' => $customerUser->id,
                'partner_id' => $partner->id,
                'service_id' => $service->id,
                'service_title' => $service->title,
                'price_amount' => $rates[$unit],
                'price_unit' => $unit,
                'duration' => $duration,
                'subtotal' => $total,
                'total' => $total,
                'payment_method' => $method,
                'dp_amount' => $dpAmount,
                'remaining_amount' => $remaining,
                'commission_rate' => $commRate,
                'commission_amount' => $commAmount,
                'partner_net_amount' => $partnerNet,
                'status' => $status,
                'payment_status' => $payStatus,
                'schedule_type' => 'asap',
                'location_province_code' => '34',
                'location_province_name' => 'Daerah Istimewa Yogyakarta',
                'location_regency_code' => '34.71',
                'location_regency_name' => 'Kota Yogyakarta',
                'location_district_name' => 'Danurejan',
                'location_address_detail' => 'Jl. Dummy No. '.($index + 1).', Yogyakarta',
                'location_latitude' => -7.7956 + ($index * 0.001),
                'location_longitude' => 110.3695 + ($index * 0.001),
                'tos_version' => '1.0',
                'tos_agreed_at' => now()->subHours(2),
                'partner_response_deadline' => now()->addHours(1),
                'payment_deadline' => $method === 'xendit' ? now()->addHour() : null,
                'customer_proofs_uploaded' => in_array($status, ['completed'], true),
                'partner_confirmed' => in_array($status, ['completed'], true),
                'settlement_done' => in_array($status, ['completed'], true),
                'cancel_reason_code' => in_array($status, ['cancelled', 'rejected'], true) ? 'reschedule' : null,
                'created_at' => now()->subHours(3 - ($index % 3)),
            ]);

            OrderStatusHistory::create([
                'order_id' => $order->id,
                'from_status' => null,
                'to_status' => $status,
                'changed_by' => null,
                'reason_code' => 'seeder',
            ]);

            if ($method === 'xendit') {
                $payment = Payment::create([
                    'order_id' => $order->id,
                    'xendit_invoice_id' => 'INV-DUMMY-'.strtoupper(Str::random(10)),
                    'xendit_external_id' => $code.'-PAY',
                    'idempotency_key' => 'pay_'.$code,
                    'amount' => $dpAmount,
                    'status' => in_array($payStatus, ['paid', 'refunded']) ? 'paid' : 'pending',
                    'payment_channel' => in_array($payStatus, ['paid', 'refunded']) ? 'QRIS' : null,
                    'paid_at' => in_array($payStatus, ['paid', 'refunded']) ? now()->subHours(2) : null,
                    'expires_at' => now()->addHour(),
                    'invoice_url' => 'https://checkout-staging.xendit.co/web/dummy-'.$code,
                ]);

                if ($payStatus === 'refunded') {
                    Refund::create([
                        'order_id' => $order->id,
                        'payment_id' => $payment->id,
                        'idempotency_key' => 'refund_'.$code,
                        'amount' => $dpAmount,
                        'reason' => 'ORDER_CANCELLED',
                        'status' => 'succeeded',
                        'xendit_refund_id' => 'RFD-DUMMY-'.strtoupper(Str::random(8)),
                        'processed_at' => now()->subHour(),
                    ]);
                }
            }

            // Foto bukti dummy untuk order yang sudah selesai
            if (in_array($status, ['completed', 'in_progress'], true)) {
                $this->seedProofPhotos($order, $customerUser->id, $partner->id);
            }

            // Ledger untuk order selesai
            if ($status === 'completed') {
                $idKey = 'settle_'.$method.'_'.$code;
                try {
                    if ($method === 'xendit') {
                        PartnerLedger::addEntry($partner->id, $order->id, 'dp_net_credit', $partnerNet, "DP bersih {$code}", $idKey);
                    } else {
                        PartnerLedger::addEntry($partner->id, $order->id, 'cash_commission', -$commAmount, "Komisi tunai {$code}", $idKey);
                    }
                } catch (\Throwable) {
                    // Sudah ada (re-seed)
                }
            }
        }

        $this->command?->info('OrderSeeder: '.count($scenarios).' order dummy dibuat.');
    }

    private function seedProofPhotos(Order $order, int $customerId, int $partnerId): void
    {
        // Buat 3 foto bukti Customer
        for ($i = 0; $i < 3; $i++) {
            $path = "order-proofs/{$order->id}/customer/dummy-{$i}.webp";
            $this->makePlaceholderWebp(storage_path('app/private/'.$path));
            OrderProof::create([
                'order_id' => $order->id,
                'uploaded_by' => $customerId,
                'kind' => 'customer_work',
                'path' => $path,
                'mime' => 'image/webp',
                'size' => 50000,
                'latitude' => -7.7956,
                'longitude' => 110.3695,
            ]);
        }

        // 1 foto konfirmasi Mitra
        $path = "order-proofs/{$order->id}/partner/dummy-completion.webp";
        $this->makePlaceholderWebp(storage_path('app/private/'.$path));
        OrderProof::create([
            'order_id' => $order->id,
            'uploaded_by' => $partnerId,
            'kind' => 'partner_completion',
            'path' => $path,
            'mime' => 'image/webp',
            'size' => 50000,
        ]);
    }

    private function makePlaceholderWebp(string $fullPath): void
    {
        $dir = dirname($fullPath);
        if (! is_dir($dir)) {
            mkdir($dir, 0755, true);
        }
        if (function_exists('imagecreatetruecolor') && ! file_exists($fullPath)) {
            $img = imagecreatetruecolor(200, 150);
            imagefill($img, 0, 0, imagecolorallocate($img, 229, 50, 45));
            imagefilledellipse($img, 100, 75, 60, 60, imagecolorallocate($img, 255, 198, 41));
            imagewebp($img, $fullPath, 82);
            imagedestroy($img);
        }
    }
}
