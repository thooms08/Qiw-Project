<?php

namespace App\Services;

use App\Events\OrderStatusChanged;
use App\Models\Order;
use App\Models\OrderStatusHistory;
use App\Models\PartnerLedger;
use App\Models\PartnerProfile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * State machine order. Semua perpindahan status lewat sini.
 * Pakai transaksi + lock baris untuk mencegah kondisi balapan.
 *
 * Transisi yang diizinkan:
 * waiting_payment → waiting_confirmation | expired | cancelled
 * waiting_confirmation → on_the_way | rejected | cancelled | expired
 * on_the_way → partner_arrived | cancelled
 * partner_arrived → waiting_duration_approval | in_progress | cancelled
 * waiting_duration_approval → partner_arrived | in_progress
 * in_progress → completed
 */
class OrderStateService
{
    private static array $allowedTransitions = [
        'waiting_payment' => ['waiting_confirmation', 'expired', 'cancelled'],
        'waiting_confirmation' => ['on_the_way', 'rejected', 'cancelled', 'expired'],
        'on_the_way' => ['partner_arrived', 'cancelled'],
        'partner_arrived' => ['in_progress', 'waiting_duration_approval', 'cancelled'],
        'waiting_duration_approval' => ['partner_arrived', 'in_progress'],
        'in_progress' => ['completed'],
    ];

    /**
     * Repair an order whose payment was recorded as paid but whose workflow
     * status was not advanced, such as after a transient state transition error.
     */
    public function reconcilePaidPayment(Order $order): Order
    {
        $relations = $order->getRelations();
        $reconciled = DB::transaction(function () use ($order) {
            $locked = Order::where('id', $order->id)->lockForUpdate()->first();

            if (! $locked) {
                throw new \RuntimeException('Order tidak ditemukan.');
            }

            if (
                $locked->payment_method === 'xendit'
                && $locked->payment_status === 'paid'
                && $locked->status === 'waiting_payment'
            ) {
                return $this->transition($locked, 'waiting_confirmation', deferBroadcast: true);
            }

            return $locked;
        });

        $order->setRawAttributes($reconciled->getAttributes(), true);
        $order->setRelations($relations);

        return $order;
    }

    /**
     * Pindahkan status order dengan penguncian dan validasi.
     * Melempar \RuntimeException bila transisi tidak diizinkan.
     */
    public function transition(
        Order $order,
        string $toStatus,
        ?int $changedBy = null,
        ?string $reasonCode = null,
        ?string $reasonText = null,
        bool $deferBroadcast = false,
    ): Order {
        $result = DB::transaction(function () use ($order, $toStatus, $changedBy, $reasonCode, $reasonText, $deferBroadcast) {
            // Lock baris agar satu permintaan menang
            $locked = Order::where('id', $order->id)->lockForUpdate()->first();

            if (! $locked) {
                throw new \RuntimeException('Order tidak ditemukan.');
            }

            $fromStatus = $locked->status;

            if ($fromStatus === $toStatus) {
                // Sudah di status yang diminta (idempoten)
                return $locked;
            }

            $allowed = self::$allowedTransitions[$fromStatus] ?? [];
            if (! in_array($toStatus, $allowed, true)) {
                throw new \RuntimeException(
                    "Transisi status dari '{$fromStatus}' ke '{$toStatus}' tidak diizinkan."
                );
            }

            $update = ['status' => $toStatus];

            if ($reasonCode) {
                $update['cancel_reason_code'] = $reasonCode;
                $update['cancel_reason_text'] = $reasonText;
                $update['cancelled_by'] = $changedBy;
            }

            $locked->update($update);

            if ($toStatus === 'completed') {
                PartnerProfile::where('user_id', $locked->partner_id)->increment('completed_jobs');
            }

            OrderStatusHistory::create([
                'order_id' => $locked->id,
                'from_status' => $fromStatus,
                'to_status' => $toStatus,
                'changed_by' => $changedBy,
                'reason_code' => $reasonCode,
                'reason_text' => $reasonText,
            ]);

            Log::info('Order status changed', [
                'order_code' => $locked->code,
                'from' => $fromStatus,
                'to' => $toStatus,
                'by' => $changedBy,
            ]);

            $fresh = $locked->fresh();

            if (! $deferBroadcast) {
                $this->safeBroadcast($fresh);
            }

            return $fresh;
        });

        if ($deferBroadcast) {
            dispatch(fn () => $this->safeBroadcast($result))->afterResponse();
        }

        return $result;
    }

    private function safeBroadcast(Order $order): void
    {
        try {
            // Broadcast ke semua tab/perangkat Customer & Mitra (tanpa toOthers agar badge realtime selalu sinkron)
            broadcast(new OrderStatusChanged($order));
        } catch (\Throwable $e) {
            Log::warning('OrderStatusChanged broadcast failed', ['error' => $e->getMessage()]);
        }
    }

    /**
     * Jalankan penyelesaian keuangan saat order selesai (idempoten).
     * Kredit ledger Mitra sesuai metode pembayaran.
     */
    public function settle(Order $order): void
    {
        DB::transaction(function () use ($order) {
            $locked = Order::where('id', $order->id)->lockForUpdate()->first();

            if ($locked->settlement_done) {
                return; // sudah diproses
            }

            if ($locked->payment_method === 'xendit') {
                // Kredit DP bersih ke saldo Mitra
                PartnerLedger::addEntry(
                    partnerId: $locked->partner_id,
                    orderId: $locked->id,
                    type: 'dp_net_credit',
                    amount: $locked->dp_amount - $locked->commission_amount,
                    description: "DP bersih order {$locked->code} (DP - komisi {$locked->commission_rate}%)",
                    idempotencyKey: "settle_dp_{$locked->code}",
                );
            } else {
                // Order tunai: catat komisi sebagai kewajiban (negatif)
                PartnerLedger::addEntry(
                    partnerId: $locked->partner_id,
                    orderId: $locked->id,
                    type: 'cash_commission',
                    amount: -$locked->commission_amount,
                    description: "Komisi tunai order {$locked->code} ({$locked->commission_rate}%)",
                    idempotencyKey: "settle_cash_{$locked->code}",
                );
            }

            $locked->update([
                'settlement_done' => true,
                'flagged_for_review' => true,
            ]);
        });
    }
}
