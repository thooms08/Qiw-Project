<?php

namespace App\Console\Commands;

use App\Models\Order;
use App\Models\Payment;
use App\Services\OrderStateService;
use App\Services\XenditService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * Rekonsiliasi order yang masih waiting_payment padahal invoice Xendit sudah dibayar.
 * Menangkap kasus webhook yang gagal/terlambat.
 */
class ReconcilePaymentsCommand extends Command
{
    protected $signature = 'orders:reconcile-payments';

    protected $description = 'Periksa order waiting_payment yang invoice Xendit-nya sudah paid di penyedia';

    public function handle(XenditService $xendit, OrderStateService $stateService): void
    {
        if (! $xendit->isConfigured()) {
            $this->info('Xendit belum dikonfigurasi. Skip rekonsiliasi.');

            return;
        }

        // Order yang menunggu bayar dan belum expired — batas 2 jam agar tidak terlalu banyak
        $orders = Order::where('status', 'waiting_payment')
            ->where('created_at', '>', now()->subHours(2))
            ->with('activePayment')
            ->get();

        $reconciled = 0;

        foreach ($orders as $order) {
            $payment = $order->activePayment;
            if (! $payment || ! $payment->xendit_invoice_id || $payment->status === 'expired') {
                continue;
            }

            try {
                $invoiceData = $xendit->getInvoice($payment->xendit_invoice_id, 5);
                $invoiceStatus = strtolower($invoiceData['status'] ?? '');

                if (! in_array($invoiceStatus, ['paid', 'settled'], true)) {
                    continue;
                }

                DB::transaction(function () use ($order, $payment, $invoiceData, $stateService) {
                    $locked = Order::where('id', $order->id)->lockForUpdate()->first();
                    if ($locked->payment_status === 'paid') {
                        return; // webhook sudah masuk
                    }

                    Payment::where('id', $payment->id)->update([
                        'status' => 'paid',
                        'payment_channel' => $invoiceData['payment_channel'] ?? null,
                        'paid_at' => now(),
                    ]);

                    $locked->update(['payment_status' => 'paid']);

                    if ($locked->status === 'waiting_payment') {
                        $stateService->transition($locked, 'waiting_confirmation', null, 'payment_received');
                    }
                });

                $reconciled++;
                Log::info('ReconcilePayments: order dikonfirmasi', ['order' => $order->code]);
            } catch (\Throwable $e) {
                Log::warning('ReconcilePayments: gagal cek order', [
                    'order' => $order->code,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        $this->info("Rekonsiliasi selesai: {$reconciled} order dikonfirmasi dari {$orders->count()} diperiksa.");
    }
}
