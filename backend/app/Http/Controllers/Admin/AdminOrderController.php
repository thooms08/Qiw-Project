<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\OrderProof;
use App\Models\Payment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;

/**
 * Pemantauan order dan transaksi oleh Admin (hanya-baca).
 * Tanpa email/telepon pengguna.
 */
class AdminOrderController extends Controller
{
    private const ACTIVE_STATUSES = [
        'waiting_payment',
        'waiting_confirmation',
        'on_the_way',
        'partner_arrived',
        'waiting_duration_approval',
        'in_progress',
        'pending_customer_confirm',
    ];

    /**
     * Daftar semua order dengan filter.
     */
    public function index(Request $request): JsonResponse
    {
        Gate::authorize('admin.orders.view');

        $validated = $request->validate([
            'status' => ['nullable', 'string', 'max:50'],
            'payment_method' => ['nullable', 'in:cash,xendit'],
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date', 'after_or_equal:date_from'],
            'q' => ['nullable', 'string', 'max:30'],
            'flagged' => ['nullable', 'in:0,1'],
            'per_page' => ['nullable', 'integer', 'between:1,50'],
        ]);

        $perPage = (int) ($validated['per_page'] ?? 20);

        $query = Order::query()
            ->with(['customer', 'partner', 'payments', 'refund']);

        if (! empty($validated['status'])) {
            $query->where('status', $validated['status']);
        }

        if (! empty($validated['payment_method'])) {
            $query->where('payment_method', $validated['payment_method']);
        }

        if (! empty($validated['date_from'])) {
            $query->whereDate('created_at', '>=', $validated['date_from']);
        }

        if (! empty($validated['date_to'])) {
            $query->whereDate('created_at', '<=', $validated['date_to']);
        }

        if (! empty($validated['q'])) {
            $search = trim((string) $validated['q']);
            $query->where('code', 'like', "%{$search}%");
        }

        if (isset($validated['flagged'])) {
            $query->where('flagged_for_review', (bool) $validated['flagged']);
        }

        $query->latest('id');

        $paginated = $query->paginate($perPage)->withQueryString();

        return response()->json([
            'data' => collect($paginated->items())->map(fn(Order $order): array => $this->formatOrderSummary($order))->values(),
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
            ],
        ]);
    }

    /**
     * Detail order lengkap (rincian biaya, riwayat status, pembayaran, refund, ETA).
     */
    public function show(int $id): JsonResponse
    {
        Gate::authorize('admin.orders.view');

        $order = Order::with([
            'customer',
            'partner',
            'statusHistories',
            'payments',
            'refund',
            'proofs.uploader',
        ])->findOrFail($id);

        return response()->json(['order' => $this->formatOrderDetail($order)]);
    }

    /**
     * Sajikan foto bukti pelaksanaan order secara privat khusus Admin (Butir 14).
     */
    public function serveProof(int $id, int $proofId): Response
    {
        Gate::authorize('admin.orders.view');

        $proof = OrderProof::where('id', $proofId)
            ->where('order_id', $id)
            ->firstOrFail();

        if (! Storage::disk('local')->exists($proof->path)) {
            abort(404, 'Foto bukti tidak ditemukan.');
        }

        $contentType = match (true) {
            str_ends_with($proof->path, '.webp') => 'image/webp',
            str_ends_with($proof->path, '.png') => 'image/png',
            str_ends_with($proof->path, '.jpg'), str_ends_with($proof->path, '.jpeg') => 'image/jpeg',
            default => $proof->mime ?: 'image/webp',
        };

        return response()->file(
            Storage::disk('local')->path($proof->path),
            ['Content-Type' => $contentType, 'Cache-Control' => 'private, max-age=300']
        );
    }

    /**
     * @return array<string, mixed>
     */
    private function formatOrderSummary(Order $order): array
    {
        $flags = [];
        if ($order->flagged_for_review) {
            $flags[] = 'flagged';
        }
        if ($order->status === 'completed' && ! $order->customer_proofs_uploaded) {
            $flags[] = 'no_customer_proof';
        }
        if (
            $order->partner_start_latitude !== null &&
            $order->location_latitude !== null
        ) {
            $distanceKm = $this->haversineKm(
                (float) $order->partner_start_latitude,
                (float) $order->partner_start_longitude,
                (float) $order->location_latitude,
                (float) $order->location_longitude,
            );
            if ($distanceKm > 2.0) {
                $flags[] = 'partner_far_from_location';
            }
        }

        return [
            'id' => $order->id,
            'code' => $order->code,
            'status' => $order->status,
            'payment_method' => $order->payment_method,
            'payment_status' => $order->payment_status,
            'total' => $order->total,
            'dp_amount' => $order->dp_amount,
            'commission_rate' => $order->commission_rate,
            'commission_amount' => $order->commission_amount,
            'customer_name' => $order->customer?->displayName(),
            'partner_name' => $order->partner?->displayName(),
            'service_title' => $order->service_title,
            'scheduled_at' => $order->scheduled_at?->toISOString(),
            'created_at' => $order->created_at?->toISOString(),
            'flags' => $flags,
            'has_refund' => $order->refund !== null,
            'refund_status' => $order->refund?->status,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function formatOrderDetail(Order $order): array
    {
        $flags = [];
        if ($order->flagged_for_review) {
            $flags[] = 'flagged';
        }
        if ($order->status === 'completed' && ! $order->customer_proofs_uploaded) {
            $flags[] = 'no_customer_proof';
        }
        if (
            $order->partner_start_latitude !== null &&
            $order->location_latitude !== null
        ) {
            $distanceKm = $this->haversineKm(
                (float) $order->partner_start_latitude,
                (float) $order->partner_start_longitude,
                (float) $order->location_latitude,
                (float) $order->location_longitude,
            );
            if ($distanceKm > 2.0) {
                $flags[] = 'partner_far_from_location';
            }
        }

        $payments = $order->payments->map(fn(Payment $p): array => [
            'id' => $p->id,
            'status' => $p->status,
            'amount' => $p->amount,
            'payment_channel' => $p->payment_channel,
            'created_at' => $p->created_at?->toISOString(),
            'paid_at' => $p->paid_at?->toISOString(),
        ]);

        return [
            'id' => $order->id,
            'code' => $order->code,
            'status' => $order->status,
            'payment_method' => $order->payment_method,
            'payment_status' => $order->payment_status,
            'total' => $order->total,
            'subtotal' => $order->subtotal,
            'dp_amount' => $order->dp_amount,
            'remaining_amount' => $order->remaining_amount,
            'commission_rate' => $order->commission_rate,
            'commission_amount' => $order->commission_amount,
            'partner_net_amount' => $order->partner_net_amount,
            'price_unit' => $order->price_unit,
            'duration' => $order->duration,
            'service_title' => $order->service_title,
            'schedule_type' => $order->schedule_type,
            'scheduled_at' => $order->scheduled_at?->toISOString(),
            'location' => [
                'province_name' => $order->location_province_name,
                'regency_name' => $order->location_regency_name,
                'district_name' => $order->location_district_name,
                'village_name' => $order->location_village_name,
                'address_detail' => $order->location_address_detail,
                'landmark' => $order->location_landmark,
                'notes' => $order->location_notes,
                'latitude' => $order->location_latitude,
                'longitude' => $order->location_longitude,
            ],
            'eta_arrival_at' => $order->eta_arrival_at?->toISOString(),
            'eta_minutes' => $order->eta_minutes,
            'customer_name' => $order->customer?->displayName(),
            'customer_username' => $order->customer?->username,
            'partner_name' => $order->partner?->displayName(),
            'partner_username' => $order->partner?->username,
            'partner_start_latitude' => $order->partner_start_latitude,
            'partner_start_longitude' => $order->partner_start_longitude,
            'cancel_reason_code' => $order->cancel_reason_code,
            'cancel_reason_text' => $order->cancel_reason_text,
            'cancelled_by' => $order->cancelled_by,
            'customer_proofs_uploaded' => $order->customer_proofs_uploaded,
            'partner_confirmed' => $order->partner_confirmed,
            'settlement_done' => $order->settlement_done,
            'payment_deadline' => $order->payment_deadline?->toISOString(),
            'partner_response_deadline' => $order->partner_response_deadline?->toISOString(),
            'created_at' => $order->created_at?->toISOString(),
            'updated_at' => $order->updated_at?->toISOString(),
            'flags' => $flags,
            'payments' => $payments,
            'refund' => $order->refund ? [
                'id' => $order->refund->id,
                'status' => $order->refund->status,
                'amount' => $order->refund->amount,
                'reason' => $order->refund->reason,
                'xendit_refund_id' => $order->refund->xendit_refund_id,
                'failure_reason' => $order->refund->failure_reason,
                'processed_at' => $order->refund->processed_at?->toISOString(),
            ] : null,
            'proofs' => $order->proofs->map(fn(OrderProof $p): array => [
                'id' => $p->id,
                'kind' => $p->kind,
                'uploader_role' => $p->uploaded_by === $order->customer_id
                    ? 'customer'
                    : ($p->uploaded_by === $order->partner_id ? 'partner' : 'other'),
                'uploader_name' => $p->uploader?->displayName()
                    ?? ($p->uploaded_by === $order->customer_id ? $order->customer?->displayName() : $order->partner?->displayName()),
                'mime' => $p->mime ?: 'image/webp',
                'latitude' => $p->latitude,
                'longitude' => $p->longitude,
                'created_at' => $p->created_at?->toISOString(),
                'file_url' => route('admin.orders.proof', [
                    'id' => $order->id,
                    'proofId' => $p->id,
                ], false),
            ])->values(),
            'status_history' => $order->statusHistories->map(fn($h): array => [
                'status' => $h->status,
                'actor_type' => $h->actor_type ?? null,
                'created_at' => $h->created_at?->toISOString(),
            ]),
        ];
    }

    private function haversineKm(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        $r = 6371.0;
        $dLat = deg2rad($lat2 - $lat1);
        $dLng = deg2rad($lng2 - $lng1);
        $a = sin($dLat / 2) ** 2 + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) ** 2;

        return $r * 2 * atan2(sqrt($a), sqrt(1 - $a));
    }
}
