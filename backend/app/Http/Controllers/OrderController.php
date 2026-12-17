<?php

namespace App\Http\Controllers;

use App\Events\NewOrderReceived;
use App\Exceptions\XenditException;
use App\Jobs\ExpireOrderJob;
use App\Jobs\ProcessRefundJob;
use App\Jobs\SettleOrderJob;
use App\Models\AppSetting;
use App\Models\Order;
use App\Models\OrderDurationChangeRequest;
use App\Models\Payment;
use App\Models\Refund;
use App\Models\Service;
use App\Models\UserNotification;
use App\Services\OrderDurationChangeService;
use App\Services\OrderStateService;
use App\Services\XenditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

/**
 * Order sisi Customer: buat, lihat daftar, detail, batalkan, lanjutkan pembayaran.
 * Semua perhitungan dilakukan di backend.
 */
class OrderController extends Controller
{
    // -------------------------------------------------------------------------
    // Hitung ringkasan biaya (sumber kebenaran tunggal untuk frontend)
    // -------------------------------------------------------------------------

    public function quote(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'service_id' => ['required', 'integer', 'exists:services,id'],
            'price_unit' => ['prohibited'],
            'duration' => ['prohibited'],
            'payment_method' => ['required', 'in:cash,xendit'],
        ]);

        $service = Service::with('partner.profile')->findOrFail($validated['service_id']);
        $pricing = $this->calculatePricing(
            $service,
            $service->price_unit,
            max(1, $service->min_duration),
            $validated['payment_method']
        );

        // ETA: gunakan koordinat profil Customer (dari DB) — bukan dari frontend
        $eta = null;
        $customer = $request->user();
        $customerLat = $customer?->location_latitude;
        $customerLng = $customer?->location_longitude;
        $partnerLat = $service->partner?->profile?->latitude;
        $partnerLng = $service->partner?->profile?->longitude;

        if ($customerLat && $customerLng && $partnerLat && $partnerLng) {
            $roadFactor = AppSetting::getFloat('eta_road_factor', 1.3);
            $avgSpeedKmh = AppSetting::getFloat('eta_avg_speed_kmh', 30.0);
            $prepMinutes = AppSetting::getInt('eta_prep_minutes', 10);

            $earthRadius = 6371.0;
            $dLat = deg2rad($partnerLat - $customerLat);
            $dLng = deg2rad($partnerLng - $customerLng);
            $a = sin($dLat / 2) ** 2
                + cos(deg2rad($customerLat)) * cos(deg2rad($partnerLat)) * sin($dLng / 2) ** 2;
            $straightKm = $earthRadius * 2 * atan2(sqrt($a), sqrt(1 - $a));
            $estimatedKm = $straightKm * $roadFactor;
            $travelMinutes = (int) ceil(($estimatedKm / $avgSpeedKmh) * 60);
            $totalMinutes = $travelMinutes + $prepMinutes;

            $label = $totalMinutes < 60
                ? "sekitar {$totalMinutes} menit"
                : 'sekitar '.floor($totalMinutes / 60).' jam '.($totalMinutes % 60 > 0 ? ($totalMinutes % 60).' menit' : '');

            $eta = [
                'minutes' => $totalMinutes,
                'travel_minutes' => $travelMinutes,
                'prep_minutes' => $prepMinutes,
                'label' => $label,
                'distance_km' => round($estimatedKm, 1),
                'is_estimate' => true,
            ];
        }

        return response()->json(array_merge($pricing, ['eta' => $eta]));
    }

    // -------------------------------------------------------------------------
    // Buat order baru
    // -------------------------------------------------------------------------

    public function store(Request $request, XenditService $xendit): JsonResponse
    {
        $customer = $request->user();
        $clientRequestId = $request->input('client_request_id');
        if (is_string($clientRequestId) && $clientRequestId !== '') {
            $cached = Cache::get("order-req:{$customer->id}:{$clientRequestId}");
            if (is_array($cached)) {
                return response()->json($cached, 201);
            }
        }

        // Rate limit: maks 5 order baru per 10 menit per Customer
        if (RateLimiter::tooManyAttempts('order-create:'.$customer->id, 5)) {
            return response()->json(['message' => 'Terlalu banyak percobaan. Tunggu sebentar.'], 429);
        }

        $validated = $request->validate([
            'service_id' => ['required', 'integer', 'exists:services,id'],
            'payment_method' => ['required', 'in:cash,xendit'],
            'duration' => ['prohibited'],
            'price_unit' => ['prohibited'],
            'schedule_type' => ['required', 'in:asap,scheduled'],
            'scheduled_at' => ['required_if:schedule_type,scheduled', 'nullable', 'date', 'after:now'],
            // Lokasi TIDAK diterima dari frontend — diambil dari profil Customer
            'location_notes' => ['nullable', 'string', 'max:500'],
            'tos_agreed' => ['required', 'accepted'],
            'client_request_id' => ['nullable', 'string', 'max:64'],
        ], [
            'tos_agreed.accepted' => 'Kamu harus menyetujui Syarat dan Ketentuan untuk melanjutkan.',
        ]);

        $customer = $request->user();
        $clientRequestId = $validated['client_request_id'] ?? null;

        // Idempotensi klik ganda: kembalikan hasil order yang baru dibuat untuk kunci permintaan yang sama
        if ($clientRequestId) {
            $cached = Cache::get("order-req:{$customer->id}:{$clientRequestId}");
            if (is_array($cached)) {
                return response()->json($cached, 201);
            }
        }

        // Blokir jika lokasi profil Customer belum lengkap
        $customer->refresh();
        if (! $customer->hasCompleteLocation()) {
            return response()->json([
                'message' => 'Lokasi profil kamu belum lengkap. Lengkapi alamat dan titik lokasi di halaman Profil sebelum memesan.',
                'error_code' => 'location_incomplete',
            ], 422);
        }

        // Pembatasan bisnis (nonaktif di mode development, aktifkan via app_settings)
        $restrictionsEnabled = filter_var(AppSetting::get('business_restrictions_enabled', 'false'), FILTER_VALIDATE_BOOLEAN);

        if ($restrictionsEnabled) {
            // Batasi pembatalan harian
            $maxCancel = AppSetting::getInt('max_cancellations_per_day_per_customer', 3);
            $cancelToday = Order::where('customer_id', $customer->id)
                ->where('status', 'cancelled')
                ->whereDate('updated_at', today())
                ->count();
            if ($cancelToday >= $maxCancel) {
                return response()->json([
                    'message' => "Kamu sudah membatalkan {$cancelToday} pesanan hari ini. Coba lagi besok.",
                ], 422);
            }
        }

        // Ambil layanan (backend hitung ulang tarif)
        $service = Service::with(['partner.profile'])->findOrFail($validated['service_id']);

        // Pastikan Mitra sudah diverifikasi
        $partnerProfile = $service->partner?->profile;
        if (! $partnerProfile || ! in_array($partnerProfile->verification_status, ['verified', 'approved'], true)) {
            return response()->json(['message' => 'Mitra belum diverifikasi dan tidak dapat menerima pesanan.'], 422);
        }

        // Tidak bisa memesan dari diri sendiri
        if ($service->user_id === $customer->id) {
            return response()->json(['message' => 'Tidak dapat memesan layanan milik sendiri.'], 422);
        }

        // Hitung biaya (backend sumber kebenaran tunggal)
        $pricing = $this->calculatePricing(
            $service,
            $service->price_unit,
            max(1, $service->min_duration),
            $validated['payment_method']
        );

        if (! $pricing['is_total_valid']) {
            return response()->json([
                'message' => 'Tarif atau durasi layanan tidak valid untuk membuat pesanan.',
            ], 422);
        }

        if (! $pricing['is_dp_valid']) {
            $minDp = $pricing['minimum_dp'];

            return response()->json([
                'message' => 'Total biaya terlalu kecil untuk pembayaran DP via Xendit (minimum DP: Rp '.number_format($minDp, 0, ',', '.').'). Gunakan metode pembayaran tunai.',
                'minimum_dp' => $minDp,
                'dp_amount' => $pricing['dp_amount'],
            ], 422);
        }

        $subtotal = $pricing['subtotal'];
        $total = $pricing['total'];
        $dpAmount = $pricing['dp_amount'];
        $remainingAmount = $pricing['remaining_amount'];
        $paymentStatus = 'pending';

        // Komisi
        $commissionRate = AppSetting::getInt('commission_rate', 10);
        $commissionAmount = (int) round($total * $commissionRate / 100);

        $partnerNet = $validated['payment_method'] === 'xendit'
            ? $dpAmount - $commissionAmount  // Mitra dapat DP bersih
            : $total - $commissionAmount;    // Tunai: dicatat sebagai kewajiban komisi

        // Deadline
        $paymentTimeout = AppSetting::getInt('payment_timeout_minutes', 60);
        $responseTimeout = AppSetting::getInt('partner_response_timeout_minutes', 15);
        $tosVersion = AppSetting::get('tos_version', '1.0');
        $redirectBase = $this->resolveRedirectBaseUrl($request);

        $lock = $clientRequestId
            ? Cache::lock("order-submit:{$customer->id}:{$clientRequestId}", 15)
            : null;

        if ($lock && ! $lock->get()) {
            return response()->json(['message' => 'Pesanan sedang diproses. Mohon tunggu sebentar.'], 409);
        }

        try {
            if ($clientRequestId) {
                $cached = Cache::get("order-req:{$customer->id}:{$clientRequestId}");
                if (is_array($cached)) {
                    return response()->json($cached, 201);
                }
            }

            $payload = DB::transaction(function () use (
                $validated, $customer, $service, $pricing, $subtotal, $total, $commissionRate, $commissionAmount,
                $dpAmount, $remainingAmount, $partnerNet, $paymentTimeout, $responseTimeout,
                $tosVersion, $paymentStatus, $xendit, $redirectBase
            ) {
                $initialStatus = $validated['payment_method'] === 'xendit' ? 'waiting_payment' : 'waiting_confirmation';

                $order = Order::create([
                    'customer_id' => $customer->id,
                    'partner_id' => $service->user_id,
                    'service_id' => $service->id,
                    'service_title' => $service->title,
                    'price_amount' => $pricing['rate'],
                    'price_unit' => $pricing['price_unit'],
                    'duration' => $pricing['duration'],
                    'subtotal' => $subtotal,
                    'total' => $total,
                    'payment_method' => $validated['payment_method'],
                    'dp_amount' => $dpAmount,
                    'remaining_amount' => $remainingAmount,
                    'commission_rate' => $commissionRate,
                    'commission_amount' => $commissionAmount,
                    'partner_net_amount' => $partnerNet,
                    'status' => $initialStatus,
                    'payment_status' => $paymentStatus,
                    'schedule_type' => $validated['schedule_type'],
                    'scheduled_at' => $validated['scheduled_at'] ?? null,
                    // Snapshot lokasi dari profil Customer (tidak berubah bila profil diperbarui)
                    'location_province_code' => $customer->location_province_code,
                    'location_province_name' => $customer->location_province_name,
                    'location_regency_code' => $customer->location_regency_code,
                    'location_regency_name' => $customer->location_regency_name,
                    'location_district_code' => $customer->location_district_code,
                    'location_district_name' => $customer->location_district_name,
                    'location_village_code' => $customer->location_village_code,
                    'location_village_name' => $customer->location_village_name,
                    'location_address_detail' => $customer->location_address_detail,
                    'location_landmark' => $customer->location_landmark,
                    'location_notes' => $validated['location_notes'] ?? null,
                    'location_latitude' => $customer->location_latitude,
                    'location_longitude' => $customer->location_longitude,
                    'tos_version' => $tosVersion,
                    'tos_agreed_at' => now(),
                    'partner_response_deadline' => now()->addMinutes($responseTimeout),
                    'payment_deadline' => $validated['payment_method'] === 'xendit' ? now()->addMinutes($paymentTimeout) : null,
                ]);

                // Buat invoice Xendit untuk pembayaran DP; jika gagal, exception akan membatalkan seluruh transaksi
                $invoiceUrl = null;
                if ($validated['payment_method'] === 'xendit') {
                    $externalId = $order->code.'-'.Str::random(8);

                    $invoice = $xendit->createInvoice([
                        'order_id' => $order->id,
                        'order_code' => $order->code,
                        'external_id' => $externalId,
                        'amount' => $dpAmount,
                        'description' => "DP 40% - {$service->title} ({$order->code})",
                        'customer_name' => $customer->displayName(),
                        'customer_email' => $customer->email,
                        'success_redirect_url' => "{$redirectBase}/beranda/pesanan/{$order->code}?payment=success",
                        'failure_redirect_url' => "{$redirectBase}/beranda/pesanan/{$order->code}?payment=failed",
                        'callback_url' => route('xendit.webhook.invoice'),
                        'expiry_minutes' => $paymentTimeout,
                    ]);

                    Payment::create([
                        'order_id' => $order->id,
                        'xendit_invoice_id' => $invoice['id'],
                        'xendit_external_id' => $externalId,
                        'idempotency_key' => 'pay_'.$externalId,
                        'amount' => $dpAmount,
                        'status' => 'pending',
                        'expires_at' => now()->addMinutes($paymentTimeout),
                        'invoice_url' => $invoice['invoice_url'],
                    ]);

                    $invoiceUrl = $invoice['invoice_url'];

                    dispatch(new ExpireOrderJob($order->id))->delay(now()->addMinutes($paymentTimeout + 2));
                }

                // Beri tahu Mitra & Customer tentang order baru (jangan batalkan order jika broadcast gagal)
                try {
                    broadcast(new NewOrderReceived($order));
                    broadcast(new \App\Events\OrderStatusChanged($order));
                } catch (\Throwable $e) {
                    Log::warning('Order create broadcast failed', ['order_code' => $order->code, 'error' => $e->getMessage()]);
                }

                dispatch(new ExpireOrderJob($order->id))->delay(now()->addMinutes($responseTimeout + 2));

                return [
                    'order_code' => $order->code,
                    'status' => $order->status,
                    'total' => $order->total,
                    'dp_amount' => $order->dp_amount,
                    'remaining_amount' => $order->remaining_amount,
                    'invoice_url' => $invoiceUrl,
                    'message' => $validated['payment_method'] === 'xendit'
                        ? 'Pesanan berhasil dibuat. Lanjutkan pembayaran DP.'
                        : 'Pesanan berhasil dibuat. Menunggu konfirmasi Mitra.',
                ];
            });

            RateLimiter::hit('order-create:'.$customer->id, 600);

            if ($clientRequestId) {
                Cache::put("order-req:{$customer->id}:{$clientRequestId}", $payload, now()->addMinutes(10));
            }

            return response()->json($payload, 201);
        } catch (XenditException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'error_category' => $e->category,
            ], $e->httpStatus);
        } finally {
            $lock?->release();
        }
    }

    // -------------------------------------------------------------------------
    // Daftar order Customer
    // -------------------------------------------------------------------------

    public function index(Request $request, OrderStateService $stateService): JsonResponse
    {
        Order::where('customer_id', $request->user()->id)
            ->where('payment_method', 'xendit')
            ->where('payment_status', 'paid')
            ->where('status', 'waiting_payment')
            ->get()
            ->each(fn (Order $order) => $stateService->reconcilePaidPayment($order));

        $tab = $request->query('tab', 'pending');

        $statusMap = [
            'pending' => ['waiting_payment', 'waiting_confirmation'],
            'traveling' => ['on_the_way', 'partner_arrived', 'waiting_duration_approval'],
            'processing' => ['in_progress'],
            'completed' => ['completed'],
            'history' => ['cancelled', 'rejected', 'expired', 'completed'],
        ];

        $statuses = $statusMap[$tab] ?? $statusMap['history'];

        $orders = Order::where('customer_id', $request->user()->id)
            ->whereIn('status', $statuses)
            ->with(['service', 'partner.profile'])
            ->orderByDesc('created_at')
            ->paginate(10);

        return response()->json([
            'data' => $orders->items(),
            'meta' => [
                'current_page' => $orders->currentPage(),
                'last_page' => $orders->lastPage(),
                'total' => $orders->total(),
            ],
            'counts' => $this->tabCounts($request->user()->id),
        ]);
    }

    // -------------------------------------------------------------------------
    // Detail order
    // -------------------------------------------------------------------------

    public function show(Request $request, string $code, OrderStateService $stateService): JsonResponse
    {
        $order = Order::with([
            'service', 'partner.profile', 'customer',
            'statusHistories', 'activePayment', 'refund',
            'customerProofs', 'partnerProof', 'review.reply',
        ])->where('code', $code)->firstOrFail();

        $this->authorize('view', $order);
        $order = $stateService->reconcilePaidPayment($order);
        app(OrderDurationChangeService::class)->expireDueForOrder($order->id);
        $order->refresh();

        $isPartner = $request->user()->id === $order->partner_id;

        // Sembunyikan alamat lengkap dari Mitra sebelum ia menerima dan setelah selesai
        $showFullAddress = ! $isPartner || in_array($order->status, ['on_the_way', 'partner_arrived', 'waiting_duration_approval', 'in_progress'], true);

        $eta = null;
        if ($isPartner && in_array($order->status, ['on_the_way', 'in_progress'], true)) {
            $eta = $this->computeEta($request, $order);
        }

        return response()->json([
            'order' => $this->formatOrder($order, $showFullAddress, $eta),
        ]);
    }

    // -------------------------------------------------------------------------
    // Batalkan order (Customer)
    // -------------------------------------------------------------------------

    public function cancel(Request $request, string $code, OrderStateService $stateService): JsonResponse
    {
        $validated = $request->validate([
            'reason_code' => ['required', 'string', 'in:wrong_service,reschedule,price,found_alternative,other'],
            'reason_text' => ['required_if:reason_code,other', 'nullable', 'string', 'max:300'],
        ], [
            'reason_code.in' => 'Pilih alasan pembatalan yang valid.',
            'reason_text.required_if' => 'Tuliskan alasan pembatalan kamu.',
        ]);

        $order = Order::where('code', $code)->firstOrFail();
        $this->authorize('cancel', $order);

        $order = $stateService->transition(
            $order, 'cancelled',
            $request->user()->id,
            $validated['reason_code'],
            $validated['reason_text'] ?? null,
        );

        // Expire invoice yang belum dibayar
        $payment = $order->activePayment;
        if ($payment && $payment->status === 'pending' && $payment->xendit_invoice_id) {
            app(XenditService::class)->expireInvoice($payment->xendit_invoice_id);
            $payment->update(['status' => 'expired']);
        }

        // Proses refund bila DP sudah dibayar
        if ($order->needsRefund()) {
            $this->initRefund($order, 'ORDER_CANCELLED_BY_CUSTOMER');
        }

        return response()->json([
            'message' => $order->needsRefund()
                ? 'Pesanan dibatalkan. Dana DP akan dikembalikan dalam beberapa hari kerja.'
                : 'Pesanan berhasil dibatalkan.',
        ]);
    }

    // -------------------------------------------------------------------------
    // Lanjutkan pembayaran DP
    // -------------------------------------------------------------------------

    public function continuePayment(Request $request, string $code, XenditService $xendit): JsonResponse
    {
        $order = Order::with('activePayment')->where('code', $code)->firstOrFail();
        $this->authorize('view', $order);

        // DP sudah dibayar — tidak perlu lagi
        if ($order->payment_status === 'paid') {
            return response()->json(['message' => 'DP pesanan ini sudah dibayar.'], 422);
        }

        if ($order->status !== 'waiting_payment') {
            return response()->json(['message' => 'Pesanan tidak dalam status menunggu pembayaran.'], 422);
        }

        // Pengaman untuk order lama ber-DP 0 yang belum dibayar
        $minDp = (int) config('xendit.minimum_dp_amount', 10000);
        if ($order->dp_amount <= 0 && $order->total > 0) {
            $recalculatedDp = (int) floor($order->total * 0.4);
            if ($recalculatedDp >= $minDp) {
                $order->update([
                    'dp_amount' => $recalculatedDp,
                    'remaining_amount' => $order->total - $recalculatedDp,
                ]);
            }
        }

        if ($order->dp_amount < $minDp) {
            return response()->json([
                'message' => 'Nominal DP pesanan tidak valid untuk pembayaran online.',
            ], 422);
        }

        $payment = $order->activePayment;
        if ($payment && $payment->status === 'pending' && $payment->expires_at > now() && $payment->amount === $order->dp_amount) {
            return response()->json([
                'invoice_url' => $payment->invoice_url,
                'expires_at' => $payment->expires_at,
            ]);
        }

        // Invoice sudah kedaluwarsa atau nominal lama keliru, buat baru
        if (! $xendit->isConfigured()) {
            return response()->json(['message' => 'Layanan pembayaran belum dikonfigurasi.'], 503);
        }

        $paymentTimeout = AppSetting::getInt('payment_timeout_minutes', 60);
        $externalId = $order->code.'-'.Str::random(8);
        $redirectBase = $this->resolveRedirectBaseUrl($request);

        try {
            $invoice = $xendit->createInvoice([
                'order_id' => $order->id,
                'order_code' => $order->code,
                'external_id' => $externalId,
                'amount' => $order->dp_amount,
                'description' => "DP 40% - {$order->service_title} ({$order->code})",
                'customer_name' => $request->user()->displayName(),
                'customer_email' => $request->user()->email,
                'success_redirect_url' => "{$redirectBase}/beranda/pesanan/{$order->code}?payment=success",
                'failure_redirect_url' => "{$redirectBase}/beranda/pesanan/{$order->code}?payment=failed",
                'callback_url' => route('xendit.webhook.invoice'),
                'expiry_minutes' => $paymentTimeout,
            ]);
        } catch (XenditException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'error_category' => $e->category,
            ], $e->httpStatus);
        }

        Payment::create([
            'order_id' => $order->id,
            'xendit_invoice_id' => $invoice['id'],
            'xendit_external_id' => $externalId,
            'idempotency_key' => 'pay_'.$externalId,
            'amount' => $order->dp_amount,
            'status' => 'pending',
            'expires_at' => now()->addMinutes($paymentTimeout),
            'invoice_url' => $invoice['invoice_url'],
        ]);

        $order->update(['payment_deadline' => now()->addMinutes($paymentTimeout)]);

        dispatch(new ExpireOrderJob($order->id))->delay(now()->addMinutes($paymentTimeout + 2));

        return response()->json([
            'invoice_url' => $invoice['invoice_url'],
            'expires_at' => now()->addMinutes($paymentTimeout),
        ]);
    }

    // -------------------------------------------------------------------------
    // Helpers privat
    // -------------------------------------------------------------------------

    private function tabCounts(int $customerId): array
    {
        $counts = Order::where('customer_id', $customerId)
            ->selectRaw("
                SUM(CASE WHEN status IN ('waiting_payment','waiting_confirmation') THEN 1 ELSE 0 END) as pending,
                SUM(CASE WHEN status IN ('on_the_way','partner_arrived','waiting_duration_approval') THEN 1 ELSE 0 END) as traveling,
                SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as processing,
                SUM(CASE WHEN status IN ('cancelled','rejected','expired','completed') THEN 1 ELSE 0 END) as history
            ")
            ->first();

        return [
            'pending' => (int) ($counts->pending ?? 0),
            'traveling' => (int) ($counts->traveling ?? 0),
            'processing' => (int) ($counts->processing ?? 0),
            'history' => (int) ($counts->history ?? 0),
        ];
    }

    private function formatOrder(Order $order, bool $showFullAddress, ?array $eta): array
    {
        $partner = $order->partner;
        $profile = $partner?->profile;

        return [
            'code' => $order->code,
            'status' => $order->status,
            'payment_method' => $order->payment_method,
            'payment_status' => $order->payment_status,
            'dp_paid' => $order->payment_method === 'xendit' && $order->payment_status === 'paid',
            'service_id' => $order->service_id,
            'service_title' => $order->service_title,
            'price_unit' => $order->price_unit,
            'duration' => $order->duration,
            'total' => $order->total,
            'dp_amount' => $order->dp_amount,
            'remaining_amount' => $order->remaining_amount,
            'schedule_type' => $order->schedule_type,
            'scheduled_at' => $order->scheduled_at?->toISOString(),
            'created_at' => $order->created_at->toISOString(),
            'location' => $showFullAddress ? [
                'province_name' => $order->location_province_name,
                'regency_name' => $order->location_regency_name,
                'district_name' => $order->location_district_name,
                'address_detail' => $order->location_address_detail,
                'landmark' => $order->location_landmark,
                'notes' => $order->location_notes,
                'latitude' => $order->location_latitude,
                'longitude' => $order->location_longitude,
            ] : [
                'province_name' => $order->location_province_name,
                'regency_name' => $order->location_regency_name,
            ],
            'partner' => [
                'id' => $partner?->id,
                'name' => $partner?->display_name ?? $partner?->name,
                'photo_url' => $partner?->photoUrl(),
                'is_verified' => in_array($profile?->verification_status ?? '', ['verified', 'approved'], true),
            ],
            // Alasan penolakan/pembatalan oleh Mitra — tampil sopan ke Customer
            'partner_rejection_reason' => $order->status === 'rejected' && $order->cancelled_by === $order->partner_id
                ? ($order->cancel_reason_text ?? $this->rejectReasonLabel($order->cancel_reason_code))
                : null,
            'payment' => $order->activePayment ? [
                'invoice_url' => $order->activePayment->invoice_url,
                'expires_at' => $order->activePayment->expires_at?->toISOString(),
                'status' => $order->activePayment->status,
            ] : null,
            'refund' => $order->refund ? [
                'status' => $order->refund->status,
                'amount' => $order->refund->amount,
            ] : null,
            'customer_proofs_count' => $order->customerProofs->count(),
            'partner_confirmed' => $order->partner_confirmed,
            'deadline' => [
                'partner_response' => $order->partner_response_deadline?->toISOString(),
                'payment' => $order->payment_deadline?->toISOString(),
                'customer_proof' => $order->customer_proof_deadline?->toISOString(),
            ],
            'eta' => $eta,
            'eta_arrival_at' => $order->eta_arrival_at?->toISOString(),
            'eta_minutes_stored' => $order->eta_minutes,
            'flagged_for_review' => $order->flagged_for_review,
            // partner_arrived fields (untuk panel Customer)
            'partner_arrived_at' => $order->partner_arrived_at?->toISOString(),
            'waiting_timeout_at' => $order->waiting_timeout_at?->toISOString(),
            'customer_at_location' => (bool) $order->customer_at_location,
            'customer_absent_claimed' => $order->customer_absent_claimed_at !== null,
            'duration_change_request' => $this->formatDurationChangeRequest($order),
            // Ulasan
            'review' => $order->review ? [
                'id' => $order->review->id,
                'rating' => $order->review->rating,
                'comment' => $order->review->comment,
                'edited_at' => $order->review->edited_at?->toISOString(),
                'created_at' => $order->review->created_at->toISOString(),
                'reply' => $order->review->reply ? [
                    'id' => $order->review->reply->id,
                    'reply' => $order->review->reply->reply,
                    'edited_at' => $order->review->reply->edited_at?->toISOString(),
                    'created_at' => $order->review->reply->created_at?->toISOString(),
                ] : null,
            ] : null,
            'can_review' => $order->customer_id === Auth::id()
                && $order->status === 'completed'
                && ! $order->review,
        ];
    }

    private function computeEta(Request $request, Order $order): ?array
    {
        $partnerLat = $request->query('partner_lat');
        $partnerLng = $request->query('partner_lng');

        if (! $partnerLat || ! $partnerLng || ! $order->location_latitude) {
            return null;
        }

        $roadFactor = AppSetting::getFloat('eta_road_factor', 1.3);
        $avgSpeedKmh = AppSetting::getFloat('eta_avg_speed_kmh', 30.0);

        // Haversine
        $earthRadius = 6371.0;
        $dLat = deg2rad((float) $order->location_latitude - (float) $partnerLat);
        $dLng = deg2rad((float) $order->location_longitude - (float) $partnerLng);
        $a = sin($dLat / 2) ** 2
            + cos(deg2rad((float) $partnerLat)) * cos(deg2rad((float) $order->location_latitude))
            * sin($dLng / 2) ** 2;
        $straightKm = $earthRadius * 2 * atan2(sqrt($a), sqrt(1 - $a));
        $estimatedKm = $straightKm * $roadFactor;
        $minutesFloat = ($estimatedKm / $avgSpeedKmh) * 60;
        $minutes = (int) ceil($minutesFloat);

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
    // Verifikasi status pembayaran langsung ke Xendit (dipanggil saat Customer
    // kembali dari halaman pembayaran). Idempoten — aman dipanggil berulang.
    // -------------------------------------------------------------------------

    public function verifyPayment(Request $request, string $code, XenditService $xendit, OrderStateService $stateService): JsonResponse
    {
        $order = Order::with(['activePayment'])->where('code', $code)->firstOrFail();
        $this->authorize('view', $order);

        $order = $stateService->reconcilePaidPayment($order);

        // Sudah terbayar — tidak perlu re-check
        if ($order->payment_status === 'paid') {
            return response()->json([
                'paid' => true,
                'status' => $order->status,
            ]);
        }

        if ($order->status !== 'waiting_payment' || ! $order->activePayment) {
            return response()->json([
                'paid' => false,
                'status' => $order->status,
            ]);
        }

        $payment = $order->activePayment;

        // Invoice sudah expired
        if ($payment->status === 'expired' || ($payment->expires_at && $payment->expires_at->isPast())) {
            return response()->json(['paid' => false, 'status' => $order->status, 'invoice_expired' => true]);
        }

        if (! $xendit->isConfigured() || ! $payment->xendit_invoice_id) {
            return response()->json(['paid' => false, 'status' => $order->status]);
        }

        try {
            $invoiceData = $xendit->getInvoice($payment->xendit_invoice_id, 8);
        } catch (\Throwable $e) {
            Log::warning('verifyPayment: getInvoice failed', ['error' => $e->getMessage(), 'order' => $code]);

            return response()->json(['paid' => false, 'status' => $order->status, 'check_failed' => true]);
        }

        $invoiceStatus = strtolower($invoiceData['status'] ?? '');

        if (in_array($invoiceStatus, ['paid', 'settled'], true)) {
            // Idempoten: update payment dan order hanya bila belum diproses
            DB::transaction(function () use ($order, $payment, $invoiceData, $stateService) {
                $locked = Order::where('id', $order->id)->lockForUpdate()->first();
                $lockedPay = Payment::where('id', $payment->id)->lockForUpdate()->first();

                if ($locked->payment_status === 'paid') {
                    return; // sudah diproses webhook
                }

                $lockedPay->update([
                    'status' => 'paid',
                    'payment_channel' => $invoiceData['payment_channel'] ?? null,
                    'paid_at' => now(),
                ]);
                $locked->update(['payment_status' => 'paid']);

                $stateService->reconcilePaidPayment($locked);
            });

            $order->refresh();

            return response()->json(['paid' => true, 'status' => $order->status]);
        }

        if ($invoiceStatus === 'expired') {
            $payment->update(['status' => 'expired']);
        }

        return response()->json(['paid' => false, 'status' => $order->status]);
    }

    // -------------------------------------------------------------------------
    // Customer mengonfirmasi keberadaannya di lokasi (saat partner_arrived)
    // -------------------------------------------------------------------------

    public function customerAtLocation(Request $request, string $code): JsonResponse
    {
        $order = Order::where('code', $code)->firstOrFail();
        $this->authorize('view', $order);

        if ($order->status !== 'partner_arrived') {
            return response()->json(['message' => 'Tombol ini hanya tersedia saat Mitra sudah tiba di lokasi.'], 422);
        }

        if ($order->customer_at_location) {
            return response()->json(['message' => 'Kamu sudah mengonfirmasi keberadaanmu.']);
        }

        $order->update(['customer_at_location' => true]);

        // Notifikasi realtime ke Mitra
        try {
            UserNotification::sendTo(
                userId: $order->partner_id,
                type: 'customer_at_location',
                title: 'Customer sudah di lokasi',
                message: 'Customer mengonfirmasi sudah berada di lokasi. Mulai pekerjaan sekarang.',
                data: ['order_code' => $order->code],
            );
        } catch (\Throwable) {
        }

        return response()->json(['message' => 'Konfirmasi diterima. Mitra sedang menuju kamu.']);
    }

    /**
     * Customer menyetujui atau menolak durasi tambahan yang diajukan Mitra.
     */
    public function respondToDurationChange(
        Request $request,
        string $code,
        OrderStateService $stateService,
        OrderDurationChangeService $durationChangeService,
    ): JsonResponse {
        $validated = $request->validate([
            'decision' => ['required', 'in:approve,reject'],
        ]);

        $order = Order::where('code', $code)->firstOrFail();
        $this->authorize('view', $order);

        if ($request->user()->id !== $order->customer_id) {
            return response()->json(['message' => 'Aksi ini hanya bisa dilakukan Customer pemilik pesanan.'], 403);
        }

        $durationChangeService->expireDueForOrder($order->id);
        $expiredRequestId = null;
        $result = DB::transaction(function () use ($order, $validated, $request, $stateService, &$expiredRequestId) {
            $lockedOrder = Order::whereKey($order->id)->lockForUpdate()->firstOrFail();
            $changeRequest = OrderDurationChangeRequest::where('order_id', $lockedOrder->id)
                ->where('status', 'pending')
                ->lockForUpdate()
                ->latest('id')
                ->first();

            if ($lockedOrder->status !== 'waiting_duration_approval' || ! $changeRequest) {
                return ['error' => 'Tidak ada permintaan durasi tambahan yang menunggu keputusan.'];
            }

            if ($changeRequest->expires_at->isPast()) {
                $expiredRequestId = $changeRequest->id;

                return ['error' => 'Waktu persetujuan telah habis. Durasi awal tetap berlaku.'];
            }

            if ($validated['decision'] === 'approve') {
                $newTotal = (int) $changeRequest->proposed_total;
                $newDuration = $lockedOrder->duration + $changeRequest->extra_duration;
                if ($newDuration > 1440 || $newTotal !== $lockedOrder->total + $changeRequest->extra_amount) {
                    return ['error' => 'Permintaan durasi tidak valid. Hubungi bantuan jika masalah berlanjut.'];
                }

                $commissionAmount = (int) round($newTotal * $lockedOrder->commission_rate / 100);
                $partnerNet = $lockedOrder->payment_method === 'xendit'
                    ? $lockedOrder->dp_amount - $commissionAmount
                    : $newTotal - $commissionAmount;
                $proofTimeout = AppSetting::getInt('customer_proof_timeout_minutes', 60);

                $lockedOrder->update([
                    'duration' => $newDuration,
                    'subtotal' => $newTotal,
                    'total' => $newTotal,
                    'remaining_amount' => $newTotal - $lockedOrder->dp_amount,
                    'commission_amount' => $commissionAmount,
                    'partner_net_amount' => $partnerNet,
                    'customer_proof_deadline' => now()->addMinutes($proofTimeout),
                ]);
                $changeRequest->update([
                    'status' => 'approved',
                    'responded_at' => now(),
                ]);
            } else {
                $proofTimeout = null;
                $changeRequest->update([
                    'status' => 'rejected',
                    'responded_at' => now(),
                ]);
            }

            $stateService->transition(
                $lockedOrder,
                $validated['decision'] === 'approve' ? 'in_progress' : 'partner_arrived',
                $request->user()->id,
                deferBroadcast: true,
            );

            return [
                'approved' => $validated['decision'] === 'approve',
                'order_code' => $lockedOrder->code,
                'order_id' => $lockedOrder->id,
                'partner_id' => $lockedOrder->partner_id,
                'proof_timeout' => $proofTimeout,
                'total' => $lockedOrder->fresh()->total,
                'remaining_amount' => $lockedOrder->fresh()->remaining_amount,
            ];
        });

        if ($expiredRequestId !== null) {
            $durationChangeService->expireIfDue($expiredRequestId);

            return response()->json(['message' => $result['error']], 422);
        }

        if (isset($result['error'])) {
            return response()->json(['message' => $result['error']], 422);
        }

        if ($result['approved']) {
            dispatch(new SettleOrderJob($result['order_id']))
                ->delay(now()->addMinutes($result['proof_timeout'] + 5));
        }

        try {
            UserNotification::sendTo(
                userId: $result['partner_id'],
                type: 'duration_change_response',
                title: $result['approved'] ? 'Durasi tambahan disetujui' : 'Durasi tambahan ditolak',
                message: $result['approved']
                    ? 'Customer menyetujui durasi tambahan. Pekerjaan langsung dimulai dengan durasi baru.'
                    : 'Customer menolak durasi tambahan. Durasi dan harga awal tetap berlaku.',
                data: ['order_code' => $result['order_code']],
            );
        } catch (\Throwable $e) {
            Log::warning('Duration change response notification failed', ['error' => $e->getMessage()]);
        }

        return response()->json([
            'message' => $result['approved']
                ? 'Durasi tambahan disetujui. Pekerjaan langsung dimulai dengan durasi baru.'
                : 'Durasi tambahan ditolak. Durasi awal tetap berlaku.',
            'status' => $result['approved'] ? 'approved' : 'rejected',
            'order_status' => $result['approved'] ? 'in_progress' : 'partner_arrived',
            'total' => $result['total'],
            'remaining_amount' => $result['remaining_amount'],
        ]);
    }

    // -------------------------------------------------------------------------
    // Ubah metode pembayaran dari tunai ke DP (Xendit)
    // -------------------------------------------------------------------------

    public function switchToDp(Request $request, string $code, XenditService $xendit): JsonResponse
    {
        $order = Order::with('activePayment')->where('code', $code)->firstOrFail();
        $this->authorize('view', $order);

        // Hanya Customer pemilik yang boleh
        if ($request->user()->id !== $order->customer_id) {
            return response()->json(['message' => 'Aksi ini hanya bisa dilakukan oleh Customer pemilik pesanan.'], 403);
        }

        // Sudah bermetode xendit dan DP sudah terbayar — tidak dapat diubah
        if ($order->payment_method === 'xendit' && $order->payment_status === 'paid') {
            return response()->json(['message' => 'DP pesanan ini sudah dibayar. Metode tidak dapat diubah.'], 422);
        }

        // Sudah bermetode xendit (tapi belum bayar) — tidak perlu switch lagi
        if ($order->payment_method === 'xendit') {
            return response()->json(['message' => 'Pesanan ini sudah bermetode pembayaran DP.'], 422);
        }

        // Hanya boleh pada status aktif sebelum selesai/batal
        $switchableStatuses = ['waiting_confirmation', 'on_the_way', 'in_progress'];
        if (! in_array($order->status, $switchableStatuses, true)) {
            return response()->json([
                'message' => 'Metode pembayaran tidak dapat diubah pada status pesanan ini.',
            ], 422);
        }

        // Hitung DP
        $dpAmount = (int) floor($order->total * 0.4);
        $remainingAmount = $order->total - $dpAmount;
        $minDp = (int) config('xendit.minimum_dp_amount', 10000);

        if ($dpAmount < $minDp) {
            return response()->json([
                'message' => 'Total biaya terlalu kecil untuk pembayaran DP via Xendit (minimum DP: Rp '.number_format($minDp, 0, ',', '.').').',
                'minimum_dp' => $minDp,
            ], 422);
        }

        if (! $xendit->isConfigured()) {
            return response()->json(['message' => 'Layanan pembayaran belum dikonfigurasi.'], 503);
        }

        // Idempoten: gunakan invoice yang masih aktif bila ada
        $existingPayment = $order->activePayment;
        if ($existingPayment && $existingPayment->status === 'pending' && $existingPayment->expires_at > now()) {
            return response()->json([
                'invoice_url' => $existingPayment->invoice_url,
                'dp_amount' => $dpAmount,
                'remaining_amount' => $remainingAmount,
                'expires_at' => $existingPayment->expires_at->toISOString(),
            ]);
        }

        $paymentTimeout = AppSetting::getInt('payment_timeout_minutes', 60);
        $redirectBase = $this->resolveRedirectBaseUrl($request);

        return DB::transaction(function () use ($order, $xendit, $dpAmount, $remainingAmount, $paymentTimeout, $request, $redirectBase) {
            // Kunci baris agar tidak ada race condition
            $order->refresh();
            if ($order->payment_method === 'xendit') {
                return response()->json(['message' => 'Pesanan ini sudah bermetode pembayaran DP.'], 422);
            }

            // Hitung komisi ulang berdasarkan DP
            $commissionAmount = (int) round($dpAmount * $order->commission_rate / 100);
            $partnerNet = $dpAmount - $commissionAmount;

            // Simpan metode baru dan nominal
            $order->update([
                'payment_method' => 'xendit',
                'dp_amount' => $dpAmount,
                'remaining_amount' => $remainingAmount,
                'commission_amount' => $commissionAmount,
                'partner_net_amount' => $partnerNet,
                'payment_status' => 'pending',
                'payment_deadline' => now()->addMinutes($paymentTimeout),
            ]);

            $externalId = $order->code.'-sw-'.Str::random(8);

            try {
                $invoice = $xendit->createInvoice([
                    'order_id' => $order->id,
                    'order_code' => $order->code,
                    'external_id' => $externalId,
                    'amount' => $dpAmount,
                    'description' => "DP 40% (ubah metode) - {$order->service_title} ({$order->code})",
                    'customer_name' => $request->user()->displayName(),
                    'customer_email' => $request->user()->email,
                    'success_redirect_url' => "{$redirectBase}/beranda/pesanan/{$order->code}?payment=success",
                    'failure_redirect_url' => "{$redirectBase}/beranda/pesanan/{$order->code}?payment=failed",
                    'callback_url' => route('xendit.webhook.invoice'),
                    'expiry_minutes' => $paymentTimeout,
                ]);
            } catch (XenditException $e) {
                // Gagal buat invoice - batalkan perubahan metode
                $order->update([
                    'payment_method' => 'cash',
                    'dp_amount' => 0,
                    'remaining_amount' => $order->total,
                    'payment_status' => 'pending',
                    'payment_deadline' => null,
                ]);

                return response()->json([
                    'message' => $e->getMessage(),
                    'error_category' => $e->category,
                ], $e->httpStatus);
            }

            Payment::create([
                'order_id' => $order->id,
                'xendit_invoice_id' => $invoice['id'],
                'xendit_external_id' => $externalId,
                'idempotency_key' => 'pay_'.$externalId,
                'amount' => $dpAmount,
                'status' => 'pending',
                'expires_at' => now()->addMinutes($paymentTimeout),
                'invoice_url' => $invoice['invoice_url'],
            ]);

            dispatch(new ExpireOrderJob($order->id))->delay(now()->addMinutes($paymentTimeout + 2));

            return response()->json([
                'invoice_url' => $invoice['invoice_url'],
                'dp_amount' => $dpAmount,
                'remaining_amount' => $remainingAmount,
                'expires_at' => now()->addMinutes($paymentTimeout)->toISOString(),
                'message' => 'Invoice DP berhasil dibuat. Lanjutkan pembayaran.',
            ]);
        });
    }

    private function calculatePricing(Service $service, string $priceUnit, int $duration, string $paymentMethod): array
    {
        $rates = $service->priceRates();
        $rate = (int) ($rates[$priceUnit] ?? 0);
        $subtotal = (int) ceil($rate * $duration);
        $total = $subtotal;
        $minDp = (int) config('xendit.minimum_dp_amount', 10000);

        $dpAmount = $paymentMethod === 'xendit' ? (int) floor($total * 0.4) : 0;
        $remainingAmount = $total - $dpAmount;

        return [
            'rate' => $rate,
            'price_unit' => $priceUnit,
            'duration' => $duration,
            'payment_method' => $paymentMethod,
            'subtotal' => $subtotal,
            'total' => $total,
            'dp_amount' => $dpAmount,
            'remaining_amount' => $remainingAmount,
            'minimum_dp' => $minDp,
            'is_total_valid' => $total > 0,
            'is_dp_valid' => $paymentMethod !== 'xendit' || ($dpAmount > 0 && $dpAmount >= $minDp),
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

    /** Label ramah untuk kode alasan penolakan Mitra. */
    private function rejectReasonLabel(?string $code): ?string
    {
        if (! $code) {
            return null;
        }

        return match ($code) {
            'unavailable' => 'Mitra sedang tidak tersedia untuk menerima pesanan saat ini.',
            'too_far' => 'Lokasi pesanan terlalu jauh bagi Mitra.',
            'out_of_expertise' => 'Pesanan berada di luar keahlian Mitra.',
            'schedule_conflict' => 'Mitra memiliki jadwal yang bertabrakan.',
            default => 'Mitra tidak dapat menerima pesanan ini.',
        };
    }

    private function resolveRedirectBaseUrl(Request $request): string
    {
        $appUrl = rtrim((string) config('app.url', 'http://localhost:8000'), '/');
        $frontendUrl = rtrim((string) config('xendit.frontend_url', $appUrl), '/');
        $origin = rtrim((string) $request->headers->get('Origin', ''), '/');

        if ($origin !== '') {
            $originHost = parse_url($origin, PHP_URL_HOST);
            $allowedHosts = array_filter([
                parse_url($appUrl, PHP_URL_HOST),
                parse_url($frontendUrl, PHP_URL_HOST),
                'localhost',
                '127.0.0.1',
            ]);

            if ($originHost && in_array($originHost, $allowedHosts, true)) {
                return $origin;
            }
        }

        return $appUrl !== '' ? $appUrl : $frontendUrl;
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
