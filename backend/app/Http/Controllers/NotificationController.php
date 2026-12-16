<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\UserNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Notifikasi dalam aplikasi untuk pengguna yang sedang login.
 * Menyertakan ringkasan pesanan terkait (bila ada) untuk modal detail notifikasi (Butir 11).
 */
class NotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        $rawNotifications = UserNotification::where('user_id', $user->id)
            ->latest('id')
            ->limit(25)
            ->get();

        // Kumpulkan kode/ID order yang dirujuk notifikasi untuk batch query (hindari N+1)
        $orderCodes = [];
        $orderIds = [];
        foreach ($rawNotifications as $n) {
            $data = is_array($n->data) ? $n->data : [];
            if (! empty($data['order_code'])) {
                $orderCodes[] = (string) $data['order_code'];
            }
            if (! empty($data['order_id'])) {
                $orderIds[] = (int) $data['order_id'];
            }
        }

        $ordersByCode = collect();
        $ordersById = collect();
        if ($orderCodes !== [] || $orderIds !== []) {
            $orders = Order::query()
                ->where(function ($q) use ($user) {
                    $q->where('customer_id', $user->id)->orWhere('partner_id', $user->id);
                })
                ->where(function ($q) use ($orderCodes, $orderIds) {
                    if ($orderCodes !== []) {
                        $q->whereIn('code', array_unique($orderCodes));
                    }
                    if ($orderIds !== []) {
                        $q->orWhereIn('id', array_unique($orderIds));
                    }
                })
                ->get(['id', 'code', 'service_title', 'status', 'total', 'payment_method', 'scheduled_at']);

            $ordersByCode = $orders->keyBy('code');
            $ordersById = $orders->keyBy('id');
        }

        $notifications = $rawNotifications->map(function ($n) use ($ordersByCode, $ordersById): array {
            /** @var UserNotification $n */
            $data = is_array($n->data) ? $n->data : [];
            $order = null;
            if (! empty($data['order_code'])) {
                $order = $ordersByCode->get((string) $data['order_code']);
            } elseif (! empty($data['order_id'])) {
                $order = $ordersById->get((int) $data['order_id']);
            }

            return [
                'id' => $n->id,
                'type' => $n->type,
                'title' => $n->title,
                'message' => $n->message,
                'data' => $data,
                'order_summary' => $order ? [
                    'code' => $order->code,
                    'service_title' => $order->service_title,
                    'status' => $order->status,
                    'total' => (int) $order->total,
                    'payment_method' => $order->payment_method,
                ] : null,
                'read_at' => $n->read_at?->toISOString(),
                'created_at' => $n->created_at?->toISOString(),
            ];
        });

        $unreadCount = UserNotification::where('user_id', $user->id)
            ->whereNull('read_at')
            ->count();

        return response()->json([
            'notifications' => $notifications,
            'unread_count' => $unreadCount,
        ]);
    }

    public function markRead(Request $request, int $id): JsonResponse
    {
        $notification = UserNotification::where('id', $id)
            ->where('user_id', $request->user()->id)
            ->firstOrFail();

        if (! $notification->read_at) {
            $notification->update(['read_at' => now()]);
        }

        return response()->json(['read' => true]);
    }

    public function markAllRead(Request $request): JsonResponse
    {
        UserNotification::where('user_id', $request->user()->id)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        return response()->json(['read_all' => true]);
    }
}
