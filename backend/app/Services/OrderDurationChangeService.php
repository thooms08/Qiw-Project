<?php

namespace App\Services;

use App\Models\Order;
use App\Models\OrderDurationChangeRequest;
use App\Models\UserNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class OrderDurationChangeService
{
    public function expireDueForOrder(int $orderId): void
    {
        $requestIds = OrderDurationChangeRequest::where('order_id', $orderId)
            ->where('status', 'pending')
            ->where('expires_at', '<=', now())
            ->pluck('id');

        foreach ($requestIds as $requestId) {
            $this->expireIfDue((int) $requestId);
        }
    }

    public function expireIfDue(int $requestId): bool
    {
        $expired = DB::transaction(function () use ($requestId) {
            $changeRequest = OrderDurationChangeRequest::whereKey($requestId)->lockForUpdate()->first();
            if (! $changeRequest || $changeRequest->status !== 'pending' || $changeRequest->expires_at->isFuture()) {
                return null;
            }

            $order = Order::whereKey($changeRequest->order_id)->lockForUpdate()->first();
            $changeRequest->update([
                'status' => 'expired',
                'responded_at' => now(),
            ]);

            if ($order && $order->status === 'waiting_duration_approval') {
                app(OrderStateService::class)->transition(
                    $order,
                    'partner_arrived',
                );
            }

            return [
                'order_code' => $order?->code,
                'customer_id' => $changeRequest->customer_id,
                'partner_id' => $changeRequest->partner_id,
            ];
        });

        if (! $expired) {
            return false;
        }

        foreach (
            [
                [$expired['customer_id'], 'Persetujuan durasi berakhir', 'Waktu untuk menyetujui tambahan durasi habis. Durasi awal tetap berlaku.'],
                [$expired['partner_id'], 'Permintaan durasi berakhir', 'Customer belum memberi keputusan. Durasi awal tetap berlaku dan pekerjaan dapat dilanjutkan.'],
            ] as [$userId, $title, $message]
        ) {
            try {
                UserNotification::sendTo(
                    userId: $userId,
                    type: 'duration_change_expired',
                    title: $title,
                    message: $message,
                    data: ['order_code' => $expired['order_code']],
                );
            } catch (\Throwable $e) {
                Log::warning('Duration change expiry notification failed', ['error' => $e->getMessage()]);
            }
        }

        return true;
    }
}
