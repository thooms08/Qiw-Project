<?php

namespace App\Http\Controllers;

use App\Jobs\ProcessRefundJob;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Refund;
use App\Services\OrderStateService;
use App\Services\XenditService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\RateLimiter;

/** Webhook Xendit — tidak memakai auth:sanctum, dilindungi token callback. */
class XenditWebhookController extends Controller
{
    public function invoice(Request $request, XenditService $xendit, OrderStateService $stateService)
    {
        // 1. Rate limit per IP
        if (RateLimiter::tooManyAttempts('webhook-invoice:'.$request->ip(), 60)) {
            return response()->json(['message' => 'Too many requests.'], 429);
        }
        RateLimiter::hit('webhook-invoice:'.$request->ip(), 60);

        // 2. Verifikasi token callback (perbandingan waktu-konstan)
        $token = $request->header('x-callback-token', '');
        if (! $xendit->verifyCallbackToken($token)) {
            Log::warning('Xendit webhook: invalid token from '.$request->ip());

            return response()->json(['message' => 'Unauthorized.'], 401);
        }

        $data = $request->all();
        $status = strtolower((string) ($data['status'] ?? ''));
        $externalId = $data['external_id'] ?? null;
        $eventId = $data['id'] ?? null;

        Log::info('Xendit invoice webhook', ['status' => $status, 'external_id' => $externalId]);

        if (empty($externalId)) {
            return response()->json(['message' => 'Unknown external_id.'], 200);
        }

        // 3. Cari payment berdasarkan external_id (ekspres: tanpa transaksi/lock jika tidak dikenal)
        $payment = Payment::with('order')->where('xendit_external_id', $externalId)->first();
        if (! $payment) {
            return response()->json(['message' => 'Unknown external_id.'], 200);
        }

        // 4. Idempoten: sudah diproses sebelumnya?
        if ($eventId && Payment::where('webhook_event_id', $eventId)->exists()) {
            return response()->json(['message' => 'Already processed.'], 200);
        }

        $order = $payment->order;

        // 5. Pengecekan balik ke Xendit di luar DB transaction agar tidak menahan lock baris
        if (($status === 'paid' || $status === 'settled') && $payment->xendit_invoice_id) {
            try {
                $invoiceCheck = $xendit->getInvoice($payment->xendit_invoice_id, 5);
                $confirmedStatus = $invoiceCheck['status'];
                if (! in_array($confirmedStatus, ['paid', 'settled'], true)) {
                    Log::warning('Xendit webhook: re-check status mismatch', ['confirmed' => $confirmedStatus]);

                    return response()->json(['message' => 'Status mismatch on re-check.'], 200);
                }
            } catch (\Throwable $e) {
                Log::error('Xendit webhook: re-check failed', ['error' => $e->getMessage()]);
                // Lanjutkan saja jika re-check gagal (layanan eksternal)
            }
        }

        return DB::transaction(function () use ($payment, $order, $data, $status, $eventId, $stateService) {
            // Lock baris untuk mencegah race condition
            $order = Order::where('id', $order->id)->lockForUpdate()->first();
            $payment = Payment::where('id', $payment->id)->lockForUpdate()->first();

            if ($status === 'paid' || $status === 'settled') {
                // 6. Validasi nominal dari Xendit
                $paidAmount = (int) ($data['paid_amount'] ?? $data['amount'] ?? 0);
                if ($paidAmount !== $order->dp_amount) {
                    Log::warning('Xendit webhook: amount mismatch', [
                        'expected' => $order->dp_amount,
                        'received' => $paidAmount,
                        'order_code' => $order->code,
                    ]);
                    // Tolak tanpa memproses
                    $payment->update(['webhook_data' => $data, 'webhook_event_id' => $eventId]);

                    return response()->json(['message' => 'Amount mismatch logged.'], 200);
                }

                if ($payment->status === 'paid') {
                    // Sudah diproses
                    $payment->update(['webhook_event_id' => $eventId]);

                    return response()->json(['message' => 'Already paid.'], 200);
                }

                $payment->update([
                    'status' => 'paid',
                    'payment_channel' => $data['payment_channel'] ?? null,
                    'payment_method_detail' => $data['payment_method'] ?? null,
                    'xendit_payment_id' => $data['id'] ?? null,
                    'paid_at' => now(),
                    'webhook_data' => $data,
                    'webhook_event_id' => $eventId,
                ]);

                $order->update(['payment_status' => 'paid']);

                // Pindahkan status ke waiting_confirmation (broadcast ditunda setelah respons terkirim)
                if ($order->status === 'waiting_payment') {
                    try {
                        $stateService->transition($order, 'waiting_confirmation', null, 'payment_received', null, true);
                    } catch (\Throwable $e) {
                        Log::error('Xendit webhook: state transition failed', ['error' => $e->getMessage()]);
                    }
                }
            } elseif ($status === 'expired') {
                if (! in_array($order->status, ['waiting_payment'], true)) {
                    return response()->json(['message' => 'Order not in waiting_payment.'], 200);
                }

                $payment->update(['status' => 'expired', 'webhook_data' => $data, 'webhook_event_id' => $eventId]);

                try {
                    $stateService->transition($order, 'expired', null, 'payment_expired', null, true);
                } catch (\Throwable $e) {
                    Log::error('Xendit webhook: expire transition failed', ['error' => $e->getMessage()]);
                }
            } else {
                $payment->update(['webhook_data' => $data, 'webhook_event_id' => $eventId]);
            }

            // Tangani kasus pembayaran masuk setelah order batal/expire
            if (($status === 'paid' || $status === 'settled') &&
                in_array($order->fresh()->status, ['cancelled', 'rejected', 'expired'], true)) {
                dispatch(new ProcessRefundJob($order->id));
            }

            return response()->json(['message' => 'OK'], 200);
        });
    }

    public function refund(Request $request, XenditService $xendit)
    {
        $token = $request->header('x-callback-token', '');
        if (! $xendit->verifyCallbackToken($token)) {
            return response()->json(['message' => 'Unauthorized.'], 401);
        }

        $data = $request->all();
        $xenditRefundId = $data['id'] ?? null;
        $status = strtolower($data['status'] ?? '');

        $refund = Refund::where('xendit_refund_id', $xenditRefundId)->first();
        if (! $refund) {
            return response()->json(['message' => 'Unknown refund.'], 200);
        }

        if ($status === 'succeeded') {
            $refund->update(['status' => 'succeeded', 'processed_at' => now(), 'xendit_response' => $data]);
            $refund->order->update(['payment_status' => 'refunded']);
        } elseif ($status === 'failed') {
            $refund->update(['status' => 'failed', 'failure_reason' => $data['failure_reason'] ?? null, 'xendit_response' => $data]);
            dispatch(new ProcessRefundJob($refund->order_id));
        }

        return response()->json(['message' => 'OK'], 200);
    }
}
