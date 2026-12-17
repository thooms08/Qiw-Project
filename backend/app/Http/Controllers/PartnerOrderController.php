<?php

namespace App\Http\Controllers;

use App\Jobs\AutoCancelNoShowOrderJob;
use App\Jobs\ExpireOrderDurationChangeRequestJob;
use App\Jobs\ProcessRefundJob;
use App\Jobs\SettleOrderJob;
use App\Models\AppSetting;
use App\Models\Conversation;
use App\Models\Order;
use App\Models\OrderDurationChangeRequest;
use App\Models\PartnerLedger;
use App\Models\Refund;
use App\Models\UserNotification;
use App\Services\OrderDurationChangeService;
use App\Services\OrderStateService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** Aksi Mitra: terima, tolak, mulai, konfirmasi selesai. */
class PartnerOrderController extends Controller
{
    // Daftar pesanan Mitra
    public function index(Request $request, OrderStateService $stateService): JsonResponse
    {
        Order::where('partner_id', $request->user()->id)
            ->where('payment_method', 'xendit')
            ->where('payment_status', 'paid')
            ->where('status', 'waiting_payment')
            ->get()
            ->each(fn (Order $order) => $stateService->reconcilePaidPayment($order));

        $tab = $request->query('tab', 'new');

        $statusMap = [
            'new' => ['waiting_confirmation'],
            'traveling' => ['on_the_way', 'partner_arrived', 'waiting_duration_approval'],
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
    public function show(Request $request, string $code, OrderStateService $stateService): JsonResponse
    {
        $order = Order::with(['service', 'customer', 'statusHistories', 'activePayment', 'refund', 'customerProofs', 'partnerProof'])
            ->where('code', $code)
            ->where('partner_id', $request->user()->id)
            ->firstOrFail();

        $order = $stateService->reconcilePaidPayment($order);
        app(OrderDurationChangeService::class)->expireDueForOrder($order->id);
        $order->refresh();

        $showFullAddress = in_array($order->status, ['on_the_way', 'partner_arrived', 'waiting_duration_approval', 'in_progress'], true);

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

        if ($order->status !== 'partner_arrived') {
            return response()->json(['message' => 'Pekerjaan hanya dapat dimulai setelah Mitra tiba di lokasi.'], 422);
        }
        if (! $order->customer_at_location) {
            return response()->json(['message' => 'Customer harus mengonfirmasi keberadaannya sebelum pekerjaan dimulai.'], 422);
        }
        $threshold = AppSetting::getInt('work_start_location_threshold_meters', 500);
        $flagged = false;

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

    /**
     * Mitra meminta persetujuan Customer untuk tambahan durasi dan biaya.
     */
    public function requestDurationChange(
        Request $request,
        string $code,
        OrderStateService $stateService,
    ): JsonResponse {
        $validated = $request->validate([
            'extra_duration' => ['required', 'integer', 'min:1', 'max:1440'],
        ]);

        $order = Order::where('code', $code)
            ->where('partner_id', $request->user()->id)
            ->firstOrFail();
        $this->authorize('partnerAction', $order);

        $changeRequest = DB::transaction(function () use ($order, $validated, $request, $stateService) {
            $lockedOrder = Order::whereKey($order->id)->lockForUpdate()->firstOrFail();
            if ($lockedOrder->status !== 'partner_arrived' || ! $lockedOrder->customer_at_location) {
                abort(422, 'Permintaan tambahan hanya dapat diajukan setelah Customer mengonfirmasi keberadaannya.');
            }

            $pendingExists = OrderDurationChangeRequest::where('order_id', $lockedOrder->id)
                ->where('status', 'pending')
                ->lockForUpdate()
                ->exists();
            if ($pendingExists) {
                abort(409, 'Masih ada permintaan durasi tambahan yang menunggu keputusan Customer.');
            }

            $extraDuration = (int) $validated['extra_duration'];
            $extraAmount = $lockedOrder->price_amount * $extraDuration;
            $newDuration = $lockedOrder->duration + $extraDuration;
            $newTotal = $lockedOrder->total + $extraAmount;
            $maxUnsignedInt = 4294967295;

            if ($newDuration > 1440 || $extraAmount > $maxUnsignedInt || $newTotal > $maxUnsignedInt) {
                abort(422, 'Tambahan durasi atau total biaya melampaui batas yang dapat diproses.');
            }

            $expiresAt = now()->addMinutes(AppSetting::getInt('duration_approval_timeout_minutes', 5));
            $changeRequest = OrderDurationChangeRequest::create([
                'order_id' => $lockedOrder->id,
                'partner_id' => $lockedOrder->partner_id,
                'customer_id' => $lockedOrder->customer_id,
                'extra_duration' => $extraDuration,
                'extra_amount' => $extraAmount,
                'proposed_total' => $newTotal,
                'proposed_remaining_amount' => $newTotal - $lockedOrder->dp_amount,
                'status' => 'pending',
                'expires_at' => $expiresAt,
            ]);

            $stateService->transition(
                $lockedOrder,
                'waiting_duration_approval',
                $request->user()->id,
                deferBroadcast: true,
            );

            return $changeRequest;
        });

        dispatch(new ExpireOrderDurationChangeRequestJob($changeRequest->id))
            ->delay($changeRequest->expires_at);

        try {
            UserNotification::sendTo(
                userId: $changeRequest->customer_id,
                type: 'duration_change_request',
                title: 'Persetujuan tambahan durasi diperlukan',
                message: 'Mitra mengajukan tambahan durasi dan biaya. Tinjau rincian pesanan sebelum menyetujui.',
                data: ['order_code' => $order->code],
            );
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::warning('Duration change request notification failed', ['error' => $e->getMessage()]);
        }

        return response()->json([
            'message' => 'Permintaan durasi tambahan dikirim ke Customer.',
            'request' => [
                'id' => $changeRequest->id,
                'extra_duration' => $changeRequest->extra_duration,
                'extra_amount' => $changeRequest->extra_amount,
                'proposed_total' => $changeRequest->proposed_total,
                'proposed_remaining_amount' => $changeRequest->proposed_remaining_amount,
                'expires_at' => $changeRequest->expires_at->toISOString(),
            ],
        ], 201);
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

        if ($order->customerProofs->count() < 3) {
            return response()->json(['message' => 'Customer harus mengunggah minimal 3 foto bukti terlebih dahulu.'], 422);
        }

        if (! $order->partnerProof()->exists()) {
            return response()->json(['message' => 'Upload foto konfirmasi selesai terlebih dahulu.'], 422);
        }

        if (! $order->customer_proofs_uploaded) {
            $order->update(['customer_proofs_uploaded' => true]);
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

    // -------------------------------------------------------------------------
    // Mitra tiba di lokasi
    // -------------------------------------------------------------------------

    /**
     * Mitra menekan "Saya Sudah Tiba".
     * Cek radius lokasi, transisi ke partner_arrived, mulai hitung mundur.
     */
    public function arrive(Request $request, string $code, OrderStateService $stateService): JsonResponse
    {
        $validated = $request->validate([
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
        ]);

        $order = Order::where('code', $code)->where('partner_id', $request->user()->id)->firstOrFail();
        $this->authorize('partnerAction', $order);

        if ($order->status !== 'on_the_way') {
            return response()->json(['message' => 'Tombol ini hanya tersedia saat Mitra dalam perjalanan.'], 422);
        }

        $partnerLat = (float) $validated['latitude'];
        $partnerLng = (float) $validated['longitude'];
        $orderLat = (float) ($order->location_latitude ?? 0);
        $orderLng = (float) ($order->location_longitude ?? 0);

        $distanceMeters = (int) $this->haversineMeters($partnerLat, $partnerLng, $orderLat, $orderLng);
        $radiusMeters = AppSetting::getInt('partner_arrival_radius_meters', 200);

        if ($distanceMeters > $radiusMeters) {
            return response()->json([
                'message' => "Kamu masih berjarak sekitar {$distanceMeters} meter dari lokasi order. Dekati lokasi (radius {$radiusMeters} meter) lalu coba lagi.",
                'distance_meters' => $distanceMeters,
                'required_radius' => $radiusMeters,
            ], 422);
        }

        $waitMinutes = AppSetting::getInt('customer_wait_minutes', 15);
        $autoMinutes = AppSetting::getInt('no_show_auto_cancel_minutes', 60);
        $arrivedAt = now();
        $waitingTimeoutAt = $arrivedAt->copy()->addMinutes($waitMinutes);

        $order->update([
            'partner_arrived_at' => $arrivedAt,
            'arrived_latitude' => $partnerLat,
            'arrived_longitude' => $partnerLng,
            'arrived_distance_meters' => $distanceMeters,
            'waiting_timeout_at' => $waitingTimeoutAt,
        ]);

        $order = $stateService->transition($order, 'partner_arrived', $request->user()->id);

        // Notifikasi realtime ke Customer
        try {
            UserNotification::sendTo(
                userId: $order->customer_id,
                type: 'partner_arrived',
                title: 'Mitra sudah tiba di lokasimu!',
                message: 'Mitra sudah tiba. Segera temui Mitra atau tekan "Saya sudah di lokasi". Mitra akan menunggu '.$waitMinutes.' menit.',
                data: ['order_code' => $order->code, 'wait_minutes' => $waitMinutes],
            );
        } catch (\Throwable) {
        }

        // Auto-cancel setelah waiting_timeout + no_show_auto_cancel_minutes bila tidak ada tindakan
        dispatch(new AutoCancelNoShowOrderJob($order->id))
            ->delay($waitingTimeoutAt->copy()->addMinutes($autoMinutes));

        return response()->json([
            'message' => 'Berhasil. Mitra sudah tercatat tiba di lokasi. Menunggu Customer.',
            'partner_arrived_at' => $arrivedAt->toISOString(),
            'waiting_timeout_at' => $waitingTimeoutAt->toISOString(),
            'wait_minutes' => $waitMinutes,
            'distance_meters' => $distanceMeters,
        ]);
    }

    /**
     * Mitra mengajukan klaim "Customer tidak ada di lokasi".
     * Hanya bisa setelah hitung mundur habis dan Mitra masih dalam radius.
     */
    public function claimAbsent(Request $request, string $code, OrderStateService $stateService): JsonResponse
    {
        $validated = $request->validate([
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
        ]);

        $order = Order::where('code', $code)->where('partner_id', $request->user()->id)->firstOrFail();
        $this->authorize('partnerAction', $order);

        if ($order->status !== 'partner_arrived') {
            return response()->json(['message' => 'Klaim hanya dapat diajukan setelah Mitra tiba di lokasi.'], 422);
        }

        if ($order->customer_at_location) {
            return response()->json(['message' => 'Customer sudah mengonfirmasi keberadaannya di lokasi. Klaim tidak dapat diajukan.'], 422);
        }

        if ($order->customer_absent_claimed_at !== null) {
            return response()->json(['message' => 'Klaim sudah pernah diajukan untuk order ini.'], 422);
        }

        // Hitung mundur harus sudah habis
        if ($order->waiting_timeout_at && $order->waiting_timeout_at->isFuture()) {
            $remainingSeconds = (int) now()->diffInSeconds($order->waiting_timeout_at, false);
            $remainingMinutes = (int) ceil($remainingSeconds / 60);

            return response()->json([
                'message' => "Waktu tunggu belum habis. Tunggu sekitar {$remainingMinutes} menit lagi sebelum mengajukan klaim.",
                'waiting_timeout_at' => $order->waiting_timeout_at->toISOString(),
            ], 422);
        }

        // Cek ulang: Mitra masih dalam radius
        $partnerLat = (float) $validated['latitude'];
        $partnerLng = (float) $validated['longitude'];
        $orderLat = (float) ($order->location_latitude ?? 0);
        $orderLng = (float) ($order->location_longitude ?? 0);

        $distanceMeters = (int) $this->haversineMeters($partnerLat, $partnerLng, $orderLat, $orderLng);
        $radiusMeters = AppSetting::getInt('partner_arrival_radius_meters', 200);

        if ($distanceMeters > $radiusMeters) {
            return response()->json([
                'message' => "Kamu sudah berjarak {$distanceMeters} meter dari lokasi order. Klaim hanya dapat diajukan dari dalam radius {$radiusMeters} meter.",
                'distance_meters' => $distanceMeters,
            ], 422);
        }

        $result = DB::transaction(function () use ($order, $stateService, $request) {
            $locked = Order::lockForUpdate()->find($order->id);

            if (! $locked || $locked->status !== 'partner_arrived') {
                return ['error' => 'Status order berubah. Muat ulang halaman.', 'code' => 422];
            }

            if ($locked->customer_absent_claimed_at !== null) {
                return ['error' => 'Klaim sudah pernah diajukan.', 'code' => 422];
            }

            $locked->update(['customer_absent_claimed_at' => now()]);

            $stateService->transition(
                $locked,
                'cancelled',
                $request->user()->id,
                'customer_absent',
                'Customer tidak ada di lokasi.',
            );

            $compensationAmount = 0;
            $refundAmount = 0;

            if ($locked->payment_method === 'xendit' && $locked->dp_amount > 0) {
                // Kompensasi = persentase DP (tidak melebihi DP)
                $compensationPct = AppSetting::getInt('compensation_percent_of_dp', 50);
                $compensationAmount = (int) min(
                    round($locked->dp_amount * $compensationPct / 100),
                    $locked->dp_amount
                );
                $refundAmount = $locked->dp_amount - $compensationAmount;

                // Kredit kompensasi ke saldo Mitra
                try {
                    PartnerLedger::addEntry(
                        partnerId: $locked->partner_id,
                        orderId: $locked->id,
                        type: 'partner_compensation',
                        amount: $compensationAmount,
                        description: "Kompensasi Customer tidak ada — order {$locked->code} ({$compensationPct}% dari DP)",
                        idempotencyKey: "compensation_{$locked->code}",
                    );
                } catch (\Throwable) {
                }

                // Refund sisa DP ke Customer (parsial atau penuh jika kompensasi = 0)
                if ($refundAmount > 0) {
                    $payment = $locked->payments()->where('status', 'paid')->latest()->first();
                    if ($payment) {
                        $refund = Refund::firstOrCreate(
                            ['order_id' => $locked->id],
                            [
                                'payment_id' => $payment->id,
                                'idempotency_key' => 'refund_absent_'.$locked->code,
                                'amount' => $refundAmount,
                                'reason' => 'CUSTOMER_ABSENT',
                                'status' => 'pending',
                            ]
                        );
                        if ($refund->wasRecentlyCreated || $refund->status === 'pending') {
                            dispatch(new ProcessRefundJob($locked->id));
                        }
                    }
                }
            }
            // Order tunai: batalkan tanpa kompensasi, tidak ada uang yang perlu dikembalikan

            // Notifikasi Customer
            try {
                $customerMsg = $locked->payment_method === 'xendit' && $locked->dp_amount > 0
                    ? 'Pesanan '.($locked->code).' dibatalkan karena Customer tidak ada di lokasi. Sebagian DP dikembalikan ke kamu.'
                    : 'Pesanan '.($locked->code).' dibatalkan karena kamu tidak ada di lokasi saat Mitra tiba.';

                UserNotification::sendTo(
                    userId: $locked->customer_id,
                    type: 'order_cancelled_customer_absent',
                    title: 'Pesanan dibatalkan',
                    message: $customerMsg,
                    data: [
                        'order_code' => $locked->code,
                        'compensation_amount' => $compensationAmount,
                        'refund_amount' => $refundAmount,
                    ],
                );
            } catch (\Throwable) {
            }

            return [
                'compensation_amount' => $compensationAmount,
                'refund_amount' => $refundAmount,
            ];
        });

        if (isset($result['error'])) {
            return response()->json(['message' => $result['error']], $result['code']);
        }

        $msg = 'Klaim diajukan. Pesanan dibatalkan.';
        if ($order->payment_method === 'xendit' && $result['compensation_amount'] > 0) {
            $msg .= ' Kompensasi Rp '.number_format($result['compensation_amount'], 0, ',', '.').' dikreditkan ke saldo kamu.';
        }
        if ($result['refund_amount'] > 0) {
            $msg .= ' Sisa DP Rp '.number_format($result['refund_amount'], 0, ',', '.').' dikembalikan ke Customer.';
        }

        return response()->json([
            'message' => $msg,
            'compensation_amount' => $result['compensation_amount'],
            'refund_amount' => $result['refund_amount'],
        ]);
    }

    // -------------------------------------------------------------------------
    // Batalkan karena kendala (saat on_the_way atau partner_arrived)
    // -------------------------------------------------------------------------
    public function cancelByPartner(Request $request, string $code, OrderStateService $stateService): JsonResponse
    {
        $validated = $request->validate([
            'reason_text' => ['required', 'string', 'max:300'],
        ]);

        $order = Order::where('code', $code)->where('partner_id', $request->user()->id)->firstOrFail();
        $this->authorize('partnerAction', $order);

        if (! in_array($order->status, ['on_the_way', 'partner_arrived'], true)) {
            return response()->json(['message' => 'Pembatalan hanya bisa dilakukan saat dalam perjalanan atau setelah tiba di lokasi.'], 422);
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
            'price_amount' => $order->price_amount,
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
                    ? "https://www.google.com/maps?q={$order->location_latitude},{$order->location_longitude}"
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
            'partner_proof_uploaded' => $order->partnerProof !== null,
            'partner_confirmed' => $order->partner_confirmed,
            'deadline' => [
                'partner_response' => $order->partner_response_deadline?->toISOString(),
                'customer_proof' => $order->customer_proof_deadline?->toISOString(),
            ],
            'eta' => $eta,
            'eta_arrival_at' => $order->eta_arrival_at?->toISOString(),
            'eta_minutes_stored' => $order->eta_minutes,
            'flagged_for_review' => $order->flagged_for_review,
            // partner_arrived fields
            'partner_arrived_at' => $order->partner_arrived_at?->toISOString(),
            'waiting_timeout_at' => $order->waiting_timeout_at?->toISOString(),
            'customer_at_location' => (bool) $order->customer_at_location,
            'customer_absent_claimed' => $order->customer_absent_claimed_at !== null,
            'duration_change_request' => $this->formatDurationChangeRequest($order),
        ];
    }

    private function formatDurationChangeRequest(Order $order): ?array
    {
        $changeRequest = $order->latestDurationChangeRequest;
        if (! $changeRequest) {
            return null;
        }

        return [
            'id' => $changeRequest->id,
            'extra_duration' => $changeRequest->extra_duration,
            'extra_amount' => $changeRequest->extra_amount,
            'proposed_total' => $changeRequest->proposed_total,
            'proposed_remaining_amount' => $changeRequest->proposed_remaining_amount,
            'status' => $changeRequest->status,
            'expires_at' => $changeRequest->expires_at?->toISOString(),
        ];
    }

    private function tabCounts(int $partnerId): array
    {
        $counts = Order::where('partner_id', $partnerId)
            ->selectRaw("
                SUM(CASE WHEN status = 'waiting_confirmation' THEN 1 ELSE 0 END) as new_orders,
                SUM(CASE WHEN status IN ('on_the_way','partner_arrived','waiting_duration_approval') THEN 1 ELSE 0 END) as traveling,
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
            'maps_url' => "https://www.google.com/maps?q={$order->location_latitude},{$order->location_longitude}",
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
