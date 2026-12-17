<?php

namespace App\Jobs;

use App\Enums\Role;
use App\Models\Order;
use App\Models\Refund;
use App\Models\User;
use App\Models\UserNotification;
use App\Services\XenditService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

/** Proses pengembalian dana ke Xendit (aman dijalankan berulang). */
class ProcessRefundJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    public int $backoff = 60;

    public function __construct(public readonly int $orderId) {}

    public function handle(XenditService $xendit): void
    {
        $order = Order::with('refund', 'activePayment')->find($this->orderId);

        if (! $order) {
            return;
        }

        $refund = $order->refund;
        $payment = $order->payments()->where('status', 'paid')->latest()->first();

        if (! $refund || ! $payment) {
            Log::warning('ProcessRefundJob: refund or payment not found', ['order_id' => $this->orderId]);

            return;
        }

        // Sudah selesai
        if (in_array($refund->status, ['succeeded', 'manual'], true)) {
            return;
        }

        if (! $xendit->isConfigured()) {
            DB::transaction(function () use ($refund, $order): void {
                $refund->update([
                    'status' => 'manual',
                    'failure_reason' => 'Layanan pembayaran belum dikonfigurasi.',
                ]);
                $order->update(['payment_status' => 'refund_manual']);
            });
            $this->notifyAdmins($refund, $order);
            Log::info('ProcessRefundJob: Xendit not configured, marked manual', ['order_id' => $this->orderId]);

            return;
        }

        $result = $xendit->createRefund([
            'invoice_id' => $payment->xendit_invoice_id,
            'amount' => $refund->amount,
            'reason' => $refund->reason ?? 'ORDER_CANCELLED',
            'idempotency_key' => $refund->idempotency_key,
        ]);

        DB::transaction(function () use ($refund, $order, $result) {
            if ($result['success']) {
                $refund->update([
                    'status' => 'succeeded',
                    'xendit_refund_id' => $result['refund_id'],
                    'xendit_reference_id' => $result['reference_id'] ?? null,
                    'xendit_response' => $result['response'] ?? null,
                    'processed_at' => now(),
                ]);
                $order->update(['payment_status' => 'refunded']);
            } elseif ($result['manual']) {
                $refund->update([
                    'status' => 'manual',
                    'failure_reason' => $result['error'],
                    'xendit_response' => $result['response'] ?? null,
                ]);
                $order->update(['payment_status' => 'refund_manual']);
            } else {
                $refund->update([
                    'status' => 'failed',
                    'failure_reason' => $result['error'],
                    'xendit_response' => $result['response'] ?? null,
                ]);
                $order->update(['payment_status' => 'refund_pending']);
                // Gagal sementara: akan dicoba ulang oleh antrean
                throw new \RuntimeException('Refund gagal: '.$result['error']);
            }
        });

        if ($result['manual']) {
            $this->notifyAdmins($refund, $order);
        }
    }

    private function notifyAdmins(Refund $refund, Order $order): void
    {
        foreach (User::where('role', Role::Admin->value)->pluck('id') as $adminId) {
            try {
                UserNotification::sendTo(
                    userId: (int) $adminId,
                    type: 'refund_manual_pending',
                    title: 'Refund manual menunggu proses',
                    message: 'Refund pesanan '.$order->code.' sebesar Rp '.number_format($refund->amount, 0, ',', '.').' memerlukan tindakan Admin.',
                    data: [
                        'refund_id' => $refund->id,
                        'order_code' => $order->code,
                        'amount' => $refund->amount,
                    ],
                );
            } catch (Throwable $e) {
                Log::warning('Manual refund admin notification could not be created', [
                    'refund_id' => $refund->id,
                    'admin_id' => $adminId,
                    'error' => $e->getMessage(),
                ]);
            }
        }
    }
}
