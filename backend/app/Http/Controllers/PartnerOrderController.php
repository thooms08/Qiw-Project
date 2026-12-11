<?php

namespace App\Http\Controllers;

use App\Jobs\ProcessRefundJob;
use App\Jobs\SettleOrderJob;
use App\Models\AppSetting;
use App\Models\Conversation;
use App\Models\Order;
use App\Models\Refund;
use App\Services\OrderStateService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/** Aksi Mitra: terima, tolak, mulai, konfirmasi selesai. */
class PartnerOrderController extends Controller
{
    // Daftar pesanan Mitra
    public function index(Request $request): JsonResponse
    {
        $tab = $request->query('tab', 'new');

        $statusMap = [
            'new' => ['waiting_confirmation'],
            'traveling' => ['on_the_way'],
            'processing' => ['in_progress'],
            'completed' => ['completed'],
            'history' => ['completed', 'rejected', 'cancelled', 'expired'],
        ];

        $statuses = $statusMap[$tab] ?? $statusMap['history'];

        $orders = Order::where('partner_id', $request->user()->id)
            ->whereIn('status', $statuses)
            ->with(['service', 'customer'])
            ->orderByDesc('created_at')
            ->paginate(10);

        return response()->json([
            'data' => $orders->items(),
            'meta' => ['current_page' => $orders->currentPage(), 'last_page' => $orders->lastPage(), 'total' => $orders->total()],
            'counts' => $this->tabCounts($request->user()->id),
        ]);
    }

    // Detail pesanan Mitra
    public function show(Request $request, string $code): JsonResponse
    {
        $order = Order::with(['service', 'customer', 'statusHistories', 'activePayment', 'refund', 'customerProofs', 'partnerProof'])
            ->where('code', $code)
            ->where('partner_id', $request->user()->id)
            ->firstOrFail();

        $showFullAddress = in_array($order->status, ['on_the_way', 'in_progress'], true);

        $eta = null;
        if ($showFullAddress && $order->location_latitude) {
            $partnerLat = $request->query('partner_lat');
            $partnerLng = $request->query('partner_lng');
            if ($partnerLat && $partnerLng) {
                $eta = $this->computeEta((float) $partnerLat, (float) $partnerLng, $order);
            }
        }

        return response()->json(['order' => $this->formatForPartner($order, $showFullAddress, $eta)]);
    }

    // Terima order
    public function accept(Request $request, string $code, OrderStateService $stateService): JsonResponse
    {
        $order = Order::where('code', $code)->where('partner_id', $request->user()->id)->firstOrFail();
        $this->authorize('partnerAction', $order);

        $order = $stateService->transition($order, 'on_the_way', $request->user()->id);

        // Hitung dan simpan ETA berdasarkan koordinat domisili Mitra
        $partner = $request->user()->load('profile');
        $partnerLat = $partner->profile?->latitude;
        $partnerLng = $partner->profile?->longitude;

        if ($partnerLat && $partnerLng && $order->location_latitude && $order->location_longitude) {
            $etaData = $this->computeEta((float) $partnerLat, (float) $partnerLng, $order);
            if ($etaData) {
                $order->update([
                    'eta_arrival_at' => now()->addMinutes($etaData['minutes']),
                    'eta_minutes' => $etaData['minutes'],
                ]);
            }
        }

        $fresh = $order->fresh();

        return response()->json([
            'message' => 'Pesanan diterima. Menuju lokasi Customer.',
            'order' => $this->formatForPartner($fresh, true, null),
        ]);
    }

    // Tolak order
    public function reject(Request $request, string $code, OrderStateService $stateService): JsonResponse
    {
        $validated = $request->validate([
            'reason_code' => ['required', 'string', 'in:unavailable,too_far,out_of_expertise,schedule_conflict,other'],
            'reason_text' => ['required_if:reason_code,other', 'nullable', 'string', 'max:300'],
        ]);

        $order = Order::where('code', $code)->where('partner_id', $request->user()->id)->firstOrFail();
        $this->authorize('partnerAction', $order);

        $order = $stateService->transition(
            $order, 'rejected', $request->user()->id,
            $validated['reason_code'], $validated['reason_text'] ?? null
        );

        if ($order->needsRefund()) {
            $this->initRefund($order, 'ORDER_REJECTED_BY_PARTNER');
        }

        return response()->json(['message' => 'Pesanan ditolak.']);
    }

    // Mulai pekerjaan
    public function startWork(Request $request, string $code, OrderStateService $stateService): JsonResponse
    {
        $validated = $request->validate([
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
        ]);

        $order = Order::where('code', $code)->where('partner_id', $request->user()->id)->firstOrFail();
        $this->authorize('partnerAction', $order);

        $flagged = false;
        $threshold = AppSetting::getInt('work_start_location_threshold_meters', 500);

        if (isset($validated['latitude'], $validated['longitude'], $order->location_latitude, $order->location_longitude)) {
            $distance = $this->haversineMeters(
                (float) $validated['latitude'], (float) $validated['longitude'],
                (float) $order->location_latitude, (float) $order->location_longitude
            );
            $flagged = $distance > $threshold;
        }

        $order->update([
            'partner_start_latitude' => $validated['latitude'] ?? null,
            'partner_start_longitude' => $validated['longitude'] ?? null,
            'flagged_for_review' => $flagged,
        ]);

        $order = $stateService->transition($order, 'in_progress', $request->user()->id);

        // Jadwalkan batas waktu foto Customer
        $proofTimeout = AppSetting::getInt('customer_proof_timeout_minutes', 60);
        $order->update(['customer_proof_deadline' => now()->addMinutes($proofTimeout)]);

        dispatch(new SettleOrderJob($order->id))->delay(now()->addMinutes($proofTimeout + 5));

        return response()->json(['message' => 'Pekerjaan dimulai.', 'flagged_for_review' => $flagged]);
    }

    // Konfirmasi selesai (geser + foto Customer)
    public function confirmComplete(Request $request, string $code, OrderStateService $stateService): JsonResponse
    {
        $order = Order::with('customerProofs', 'partnerProof')
            ->where('code', $code)
            ->where('partner_id', $request->user()->id)
            ->firstOrFail();

        $this->authorize('partnerAction', $order);

        if ($order->status !== 'in_progress') {
            return response()->json(['message' => 'Pekerjaan belum dimulai.'], 422);
        }

        if (! $order->partnerProof()->exists()) {
            return response()->json(['message' => 'Upload foto konfirmasi selesai terlebih dahulu.'], 422);
        }

        $order->update(['partner_confirmed' => true]);

        if ($order->isBothSidesConfirmed()) {
            $order = $stateService->transition($order, 'completed', $request->user()->id);
            $stateService->settle($order);
        }

        $cashInfo = '';
        if (! $order->isBothSidesConfirmed()) {
            $cashInfo = $order->payment_method === 'cash'
                ? ' Terima pembayaran tunai Rp '.number_format($order->total, 0, ',', '.').' dari Customer.'
                : ' Terima sisa pembayaran tunai Rp '.number_format($order->remaining_amount, 0, ',', '.').' dari Customer.';
        }

        return response()->json([
            'message' => 'Konfirmasi diterima.'.$cashInfo,
            'both_confirmed' => $order->isBothSidesConfirmed(),
            'partner_confirmed' => true,
        ]);
    }

    // Batalkan karena kendala (saat on_the_way)
    public function cancelByPartner(Request $request, string $code, OrderStateService $stateService): JsonResponse
    {
        $validated = $request->validate([
            'reason_text' => ['required', 'string', 'max:300'],
        ]);

        $order = Order::where('code', $code)->where('partner_id', $request->user()->id)->firstOrFail();
        $this->authorize('partnerAction', $order);

        if ($order->status !== 'on_the_way') {
            return response()->json(['message' => 'Pembatalan hanya bisa dilakukan saat dalam perjalanan.'], 422);
        }

        $order = $stateService->transition(
            $order, 'cancelled', $request->user()->id, 'partner_obstacle', $validated['reason_text']
        );

        if ($order->needsRefund()) {
            $this->initRefund($order, 'ORDER_CANCELLED_BY_PARTNER');
        }

        return response()->json(['message' => 'Pesanan dibatalkan. DP Customer akan dikembalikan.']);
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    private function formatForPartner(Order $order, bool $showFullAddress, ?array $eta): array
    {
        $customer = $order->customer;

        return [
            'code' => $order->code,
            'status' => $order->status,
            'payment_method' => $order->payment_method,
            'payment_status' => $order->payment_status,
            'dp_paid' => $order->payment_method === 'xendit' && $order->payment_status === 'paid',
            'service_title' => $order->service_title,
            'price_unit' => $order->price_unit,
            'duration' => $order->duration,
            'total' => $order->total,
            'dp_amount' => $order->dp_amount,
            'remaining_amount' => $order->remaining_amount,
            'partner_net' => $order->partner_net_amount,
            'schedule_type' => $order->schedule_type,
            'scheduled_at' => $order->scheduled_at?->toISOString(),
            'created_at' => $order->created_at->toISOString(),
            'location' => $showFullAddress ? [
                'province_name' => $order->location_province_name,
                'regency_name' => $order->location_regency_name,
                'address_detail' => $order->location_address_detail,
                'landmark' => $order->location_landmark,
                'notes' => $order->location_notes,
                'latitude' => $order->location_latitude,
                'longitude' => $order->location_longitude,
                'maps_url' => $order->location_latitude
                    ? "https://www.google.com/maps/search/?api=1&query={$order->location_latitude},{$order->location_longitude}"
                    : null,
            ] : [
                'province_name' => $order->location_province_name,
                'regency_name' => $order->location_regency_name,
            ],
            // Email & nomor telepon Customer tidak pernah dikirim ke Mitra
            'customer' => [
                'name' => $customer?->display_name ?? $customer?->name,
                'photo_url' => $customer?->photoUrl(),
            ],
            'customer_proofs_count' => $order->customerProofs->count(),
            'partner_confirmed' => $order->partner_confirmed,
            'deadline' => [
                'partner_response' => $order->partner_response_deadline?->toISOString(),
                'customer_proof' => $order->customer_proof_deadline?->toISOString(),
            ],
            'eta' => $eta,
            'eta_arrival_at' => $order->eta_arrival_at?->toISOString(),
            'eta_minutes_stored' => $order->eta_minutes,
            'flagged_for_review' => $order->flagged_for_review,
        ];
    }

    private function tabCounts(int $partnerId): array
    {
        $counts = Order::where('partner_id', $partnerId)
            ->selectRaw("
                SUM(CASE WHEN status = 'waiting_confirmation' THEN 1 ELSE 0 END) as new_orders,
                SUM(CASE WHEN status = 'on_the_way' THEN 1 ELSE 0 END) as traveling,
                SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as processing,
                SUM(CASE WHEN status IN ('cancelled','rejected','expired','completed') THEN 1 ELSE 0 END) as history
            ")
            ->first();

        return [
            'new' => (int) ($counts->new_orders ?? 0),
            'traveling' => (int) ($counts->traveling ?? 0),
            'processing' => (int) ($counts->processing ?? 0),
            'history' => (int) ($counts->history ?? 0),
        ];
    }

    private function computeEta(float $partnerLat, float $partnerLng, Order $order): ?array
    {
        $roadFactor = AppSetting::getFloat('eta_road_factor', 1.3);
        $avgSpeedKmh = AppSetting::getFloat('eta_avg_speed_kmh', 30.0);
        $earthRadius = 6371.0;

        $dLat = deg2rad($order->location_latitude - $partnerLat);
        $dLng = deg2rad($order->location_longitude - $partnerLng);
        $a = sin($dLat / 2) ** 2
            + cos(deg2rad($partnerLat)) * cos(deg2rad((float) $order->location_latitude))
            * sin($dLng / 2) ** 2;
        $straightKm = $earthRadius * 2 * atan2(sqrt($a), sqrt(1 - $a));
        $estimatedKm = $straightKm * $roadFactor;
        $minutes = (int) ceil(($estimatedKm / $avgSpeedKmh) * 60);

        $label = $minutes < 60
            ? "sekitar {$minutes} menit"
            : 'sekitar '.floor($minutes / 60).' jam '.($minutes % 60 > 0 ? ($minutes % 60).' menit' : '');

        return [
            'minutes' => $minutes,
            'label' => $label,
            'distance_km' => round($estimatedKm, 1),
            'is_estimate' => true,
            'maps_url' => "https://www.google.com/maps/dir/?api=1&destination={$order->location_latitude},{$order->location_longitude}",
        ];
    }

    // -------------------------------------------------------------------------
    // Buka / temukan percakapan dengan Customer terkait order
    // -------------------------------------------------------------------------

    /**
     * Mitra membuka percakapan dengan Customer dari halaman detail order.
     * Bila percakapan sudah ada (customer_id + partner_id), kembalikan yang ada.
     * Bila belum, buat baru.
     * Otorisasi: Mitra hanya boleh jika ia adalah Mitra pada order tersebut.
     */
    public function openChat(Request $request, string $code): JsonResponse
    {
        $partner = $request->user();
        $order = Order::with(['customer', 'service'])
            ->where('code', $code)
            ->where('partner_id', $partner->id)
            ->firstOrFail();

        $customer = $order->customer;
        if (! $customer) {
            return response()->json(['message' => 'Data Customer tidak ditemukan.'], 422);
        }

        // Cari percakapan yang sudah ada (keunikan: customer_id + partner_id)
        $conversation = Conversation::with(['customer.profile', 'partner.profile', 'service.serviceType'])
            ->where('customer_id', $customer->id)
            ->where('partner_id', $partner->id)
            ->first();

        if (! $conversation) {
            $conversation = Conversation::create([
                'customer_id' => $customer->id,
                'partner_id' => $partner->id,
                'service_id' => $order->service_id,
                'last_message_at' => now(),
            ]);
            $conversation->load(['customer.profile', 'partner.profile', 'service.serviceType']);
        }

        return response()->json([
            'uuid' => $conversation->uuid,
        ], $conversation->wasRecentlyCreated ? 201 : 200);
    }

    private function haversineMeters(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        $earthRadius = 6371000.0;
        $dLat = deg2rad($lat2 - $lat1);
        $dLng = deg2rad($lng2 - $lng1);
        $a = sin($dLat / 2) ** 2 + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) ** 2;

        return $earthRadius * 2 * atan2(sqrt($a), sqrt(1 - $a));
    }

    private function initRefund(Order $order, string $reason): void
    {
        $payment = $order->payments()->where('status', 'paid')->latest()->first();
        if (! $payment) {
            return;
        }
        $refund = Refund::firstOrCreate(
            ['order_id' => $order->id],
            [
                'payment_id' => $payment->id,
                'idempotency_key' => 'refund_'.$order->code.'_'.Str::random(8),
                'amount' => $order->dp_amount,
                'reason' => $reason,
                'status' => 'pending',
            ]
        );
        if ($refund->wasRecentlyCreated || $refund->status === 'pending') {
            dispatch(new ProcessRefundJob($order->id));
        }
    }
}
