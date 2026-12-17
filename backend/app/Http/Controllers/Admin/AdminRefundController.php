<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminAuditLog;
use App\Models\Order;
use App\Models\Refund;
use App\Models\UserNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * Pengembalian dana manual oleh Admin.
 * Refund manual terjadi ketika channel pembayaran tidak mendukung refund via API.
 * Admin memproses di luar aplikasi (dashboard Xendit), lalu menandai selesai di sini.
 */
class AdminRefundController extends Controller
{
    /**
     * Daftar refund yang perlu diproses manual.
     */
    public function index(Request $request): JsonResponse
    {
        Gate::authorize('admin.refunds.manage');

        $validated = $request->validate([
            'status' => ['nullable', 'in:manual,succeeded,failed,rejected,all'],
            'per_page' => ['nullable', 'integer', 'between:1,50'],
        ]);

        $status = $validated['status'] ?? 'manual';
        $perPage = (int) ($validated['per_page'] ?? 20);

        $query = Refund::query()->with(['order.customer', 'order.payments']);

        if ($status !== 'all') {
            $query->where('status', $status);
        }

        $query->latest('id');

        $paginated = $query->paginate($perPage)->withQueryString();

        $counts = [
            'manual' => Refund::where('status', 'manual')->count(),
            'succeeded' => Refund::where('status', 'succeeded')->count(),
            'failed' => Refund::where('status', 'failed')->count(),
            'rejected' => Refund::where('status', 'rejected')->count(),
        ];

        return response()->json([
            'data' => collect($paginated->items())->map(fn (Refund $refund): array => $this->formatRefund($refund))->values(),
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
            ],
            'counts' => $counts,
        ]);
    }

    /**
     * Detail satu refund.
     */
    public function show(int $id): JsonResponse
    {
        Gate::authorize('admin.refunds.manage');

        $refund = Refund::with(['order.customer', 'order.partner', 'order.payments'])->findOrFail($id);

        return response()->json(['refund' => $this->formatRefund($refund, detail: true)]);
    }

    /**
     * Tandai refund manual sebagai selesai.
     * Nomor referensi transaksi manual wajib diisi.
     * Idempoten: tidak bisa ditandai selesai dua kali.
     */
    public function markDone(Request $request, int $id): JsonResponse
    {
        Gate::authorize('admin.refunds.manage');

        $validated = $request->validate([
            'admin_reference' => ['required', 'string', 'min:3', 'max:200'],
            'admin_note' => ['nullable', 'string', 'max:1000'],
        ], [
            'admin_reference.required' => 'Nomor referensi transaksi manual wajib diisi.',
            'admin_reference.min' => 'Nomor referensi minimal 3 karakter.',
        ]);

        $admin = $request->user();

        $result = DB::transaction(function () use ($id, $admin, $validated, $request) {
            $refund = Refund::with(['order.customer'])
                ->lockForUpdate()
                ->findOrFail($id);

            if ($refund->status !== 'manual') {
                return ['error' => 'Refund ini sudah berstatus "'.$refund->status.'". Tidak perlu diproses lagi.', 'code' => 422];
            }

            $refund->update([
                'status' => 'succeeded',
                'admin_reference' => trim($validated['admin_reference']),
                'admin_note' => isset($validated['admin_note']) ? trim($validated['admin_note']) : null,
                'marked_done_by' => $admin->id,
                'marked_done_at' => now(),
                'reviewed_by' => $admin->id,
                'reviewed_at' => now(),
                'processed_at' => now(),
            ]);

            if ($refund->order) {
                $orderUpdates = ['payment_status' => 'refunded'];
                if ($refund->order->status === 'cancelled') {
                    $orderUpdates['status'] = 'refunded';
                }
                $refund->order->update($orderUpdates);
            }

            AdminAuditLog::record(
                admin: $admin,
                action: 'refund.manual_marked_done',
                targetType: 'refund',
                targetId: $refund->id,
                targetLabel: 'Refund #'.$refund->id.' — '.$refund->order?->code,
                reason: null,
                oldValues: ['status' => 'manual'],
                newValues: [
                    'status' => 'succeeded',
                    'admin_reference' => $validated['admin_reference'],
                ],
                metadata: ['order_code' => $refund->order?->code, 'amount' => $refund->amount],
                ipAddress: $request->ip(),
            );

            if ($refund->order?->customer_id) {
                UserNotification::sendTo(
                    userId: $refund->order->customer_id,
                    type: 'refund_done',
                    title: 'Pengembalian dana selesai',
                    message: 'Pengembalian dana untuk pesanan '.$refund->order->code.' sebesar Rp '.number_format($refund->amount, 0, ',', '.').' telah diproses.',
                    data: ['order_code' => $refund->order->code, 'amount' => $refund->amount],
                );
            }

            return ['refund' => $refund->fresh()];
        });

        if (isset($result['error'])) {
            return response()->json(['message' => $result['error']], $result['code']);
        }

        return response()->json(['message' => 'Refund manual berhasil ditandai selesai.', 'status' => 'succeeded']);
    }

    /**
     * Tolak refund manual dan beri tahu Customer beserta alasannya.
     */
    public function reject(Request $request, int $id): JsonResponse
    {
        Gate::authorize('admin.refunds.manage');

        $validated = $request->validate([
            'reason' => ['required', 'string', 'min:3', 'max:500'],
        ]);
        $admin = $request->user();

        $result = DB::transaction(function () use ($id, $admin, $validated, $request) {
            $refund = Refund::with(['order.customer'])
                ->lockForUpdate()
                ->findOrFail($id);

            if ($refund->status !== 'manual') {
                return ['error' => 'Refund ini sudah ditinjau atau tidak lagi menunggu keputusan.', 'code' => 409];
            }

            $reason = trim($validated['reason']);
            $refund->update([
                'status' => 'rejected',
                'rejection_reason' => $reason,
                'reviewed_by' => $admin->id,
                'reviewed_at' => now(),
                'processed_at' => now(),
            ]);

            if ($refund->order?->payment_status === 'refund_manual') {
                $refund->order->update(['payment_status' => 'paid']);
            }

            AdminAuditLog::record(
                admin: $admin,
                action: 'refund.manual_rejected',
                targetType: 'refund',
                targetId: $refund->id,
                targetLabel: 'Refund #'.$refund->id.' — '.$refund->order?->code,
                reason: $reason,
                oldValues: ['status' => 'manual'],
                newValues: ['status' => 'rejected', 'rejection_reason' => $reason],
                metadata: ['order_code' => $refund->order?->code, 'amount' => $refund->amount],
                ipAddress: $request->ip(),
            );

            if ($refund->order?->customer_id) {
                UserNotification::sendTo(
                    userId: $refund->order->customer_id,
                    type: 'refund_rejected',
                    title: 'Pengembalian dana ditolak',
                    message: 'Pengembalian dana untuk pesanan '.$refund->order->code.' ditolak. Alasan: '.$reason,
                    data: [
                        'order_code' => $refund->order->code,
                        'amount' => $refund->amount,
                        'reason' => $reason,
                    ],
                );
            }

            return ['refund' => $refund->fresh()];
        });

        if (isset($result['error'])) {
            return response()->json(['message' => $result['error']], $result['code']);
        }

        return response()->json([
            'message' => 'Refund ditolak dan alasan telah dikirim kepada Customer.',
            'status' => 'rejected',
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function formatRefund(Refund $refund, bool $detail = false): array
    {
        $data = [
            'id' => $refund->id,
            'status' => $refund->status,
            'amount' => $refund->amount,
            'reason' => $refund->reason,
            'admin_reference' => $refund->admin_reference,
            'admin_note' => $refund->admin_note,
            'rejection_reason' => $refund->rejection_reason,
            'failure_reason' => $refund->failure_reason,
            'reviewed_at' => $refund->reviewed_at?->toISOString(),
            'marked_done_at' => $refund->marked_done_at?->toISOString(),
            'processed_at' => $refund->processed_at?->toISOString(),
            'created_at' => $refund->created_at?->toISOString(),
            'order' => $refund->order ? [
                'id' => $refund->order->id,
                'code' => $refund->order->code,
                'status' => $refund->order->status,
                'payment_method' => $refund->order->payment_method,
                'total' => $refund->order->total,
                'customer_name' => $refund->order->customer?->displayName(),
            ] : null,
        ];

        if ($detail) {
            $data['payment_channel'] = $refund->order?->payments->last()?->payment_channel;
            $data['partner_name'] = $refund->order?->partner?->displayName();
        }

        return $data;
    }
}
