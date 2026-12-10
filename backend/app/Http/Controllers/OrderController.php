<?php

namespace App\Http\Controllers;

use App\Events\NewOrderReceived;
use App\Jobs\ExpireOrderJob;
use App\Jobs\ProcessRefundJob;
use App\Models\AppSetting;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Refund;
use App\Models\Service;
use App\Services\OrderStateService;
use App\Services\XenditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

/**
 * Order sisi Customer: buat, lihat daftar, detail, batalkan, lanjutkan pembayaran.
 * Semua perhitungan dilakukan di backend.
 */
class OrderController extends Controller
{
    // -------------------------------------------------------------------------
    // Buat order baru
    // -------------------------------------------------------------------------

    public function store(Request $request, XenditService $xendit): JsonResponse
    {
        // Rate limit: maks 5 order baru per 10 menit per Customer
        if (RateLimiter::tooManyAttempts('order-create:'.$request->user()->id, 5)) {
            return response()->json(['message' => 'Terlalu banyak percobaan. Tunggu sebentar.'], 429);
        }

        $validated = $request->validate([
            'service_id' => ['required', 'integer', 'exists:services,id'],
            'payment_method' => ['required', 'in:cash,xendit'],
            'duration' => ['required', 'integer', 'min:1', 'max:1440'],
            'price_unit' => ['required', 'in:minute,hour,day'],
            'schedule_type' => ['required', 'in:asap,scheduled'],
            'scheduled_at' => ['required_if:schedule_type,scheduled', 'nullable', 'date', 'after:now'],
            'location_province_code' => ['required', 'string', 'max:10'],
            'location_province_name' => ['required', 'string', 'max:100'],
            'location_regency_code' => ['required', 'string', 'max:10'],
            'location_regency_name' => ['required', 'string', 'max:100'],
            'location_district_code' => ['nullable', 'string', 'max:20'],
            'location_district_name' => ['nullable', 'string', 'max:100'],
            'location_village_code' => ['nullable', 'string', 'max:20'],
            'location_village_name' => ['nullable', 'string', 'max:100'],
            'location_address_detail' => ['required', 'string', 'max:500'],
            'location_landmark' => ['nullable', 'string', 'max:255'],
            'location_notes' => ['nullable', 'string', 'max:500'],
            'location_latitude' => ['required', 'numeric', 'between:-90,90'],
            'location_longitude' => ['required', 'numeric', 'between:-180,180'],
            'tos_agreed' => ['required', 'accepted'],
        ], [
            'tos_agreed.accepted' => 'Kamu harus menyetujui Syarat dan Ketentuan untuk melanjutkan.',
        ]);

        $customer = $request->user();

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

        // Hitung biaya (backend sumber kebenaran)
        $rates = $service->priceRates();
        $rateForUnit = $rates[$validated['price_unit']];
        $duration = (int) $validated['duration'];
        $subtotal = (int) ceil($rateForUnit * $duration);
        $total = $subtotal; // bisa bertambah add-on di masa depan

        // Komisi
        $commissionRate = AppSetting::getInt('commission_rate', 10);
        $commissionAmount = (int) round($total * $commissionRate / 100);

        // DP (40% dari total, dibulatkan ke bawah, sisa = total - dp agar dp+sisa = total)
        $dpAmount = 0;
        $remainingAmount = $total;
        $paymentStatus = 'pending';

        if ($validated['payment_method'] === 'xendit') {
            $dpAmount = (int) floor($total * 0.4);
            $remainingAmount = $total - $dpAmount;

            $minDp = (int) config('xendit.minimum_dp_amount', 10000);
            if ($dpAmount < $minDp) {
                return response()->json([
                    'message' => 'Total biaya terlalu kecil untuk pembayaran DP via Xendit (minimum DP: Rp '.number_format($minDp, 0, ',', '.').'). Gunakan metode pembayaran tunai.',
                    'minimum_dp' => $minDp,
                    'dp_amount' => $dpAmount,
                ], 422);
            }
        }

        $partnerNet = $validated['payment_method'] === 'xendit'
            ? $dpAmount - $commissionAmount  // Mitra dapat DP bersih
            : $total - $commissionAmount;    // Tunai: dicatat sebagai kewajiban komisi

        // Deadline
        $paymentTimeout = AppSetting::getInt('payment_timeout_minutes', 60);
        $responseTimeout = AppSetting::getInt('partner_response_timeout_minutes', 15);

        $tosVersion = AppSetting::get('tos_version', '1.0');

        RateLimiter::hit('order-create:'.$customer->id, 600);

        return DB::transaction(function () use (
            $validated, $customer, $service, $subtotal, $total, $commissionRate, $commissionAmount,
            $dpAmount, $remainingAmount, $partnerNet, $paymentTimeout, $responseTimeout,
            $tosVersion, $paymentStatus, $xendit
        ) {
            $initialStatus = $validated['payment_method'] === 'xendit' ? 'waiting_payment' : 'waiting_confirmation';

            $order = Order::create([
                'customer_id' => $customer->id,
                'partner_id' => $service->user_id,
                'service_id' => $service->id,
                'service_title' => $service->title,
                'price_amount' => (int) round($service->priceRates()[$validated['price_unit']]),
                'price_unit' => $validated['price_unit'],
                'duration' => (int) $validated['duration'],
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
                'location_province_code' => $validated['location_province_code'],
                'location_province_name' => $validated['location_province_name'],
                'location_regency_code' => $validated['location_regency_code'],
                'location_regency_name' => $validated['location_regency_name'],
                'location_district_code' => $validated['location_district_code'] ?? null,
                'location_district_name' => $validated['location_district_name'] ?? null,
                'location_village_code' => $validated['location_village_code'] ?? null,
                'location_village_name' => $validated['location_village_name'] ?? null,
                'location_address_detail' => $validated['location_address_detail'],
                'location_landmark' => $validated['location_landmark'] ?? null,
                'location_notes' => $validated['location_notes'] ?? null,
                'location_latitude' => $validated['location_latitude'],
                'location_longitude' => $validated['location_longitude'],
                'tos_version' => $tosVersion,
                'tos_agreed_at' => now(),
                'partner_response_deadline' => now()->addMinutes($responseTimeout),
                'payment_deadline' => $validated['payment_method'] === 'xendit' ? now()->addMinutes($paymentTimeout) : null,
            ]);

            // Buat invoice Xendit untuk pembayaran DP
            $invoiceUrl = null;
            if ($validated['payment_method'] === 'xendit') {
                $externalId = $order->code.'-'.Str::random(8);

                try {
                    $invoice = $xendit->createInvoice([
                        'external_id' => $externalId,
                        'amount' => $dpAmount,
                        'description' => "DP 40% - {$service->title} ({$order->code})",
                        'customer_name' => $customer->displayName(),
                        'customer_email' => $customer->email,
                        'success_redirect_url' => url("/pesanan/{$order->code}?payment=success"),
                        'failure_redirect_url' => url("/pesanan/{$order->code}?payment=failed"),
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
                } catch (\RuntimeException $e) {
                    // Batalkan order bila invoice gagal dibuat
                    $order->delete();
                    throw $e;
                }

                // Jadwalkan expire order setelah batas waktu pembayaran
                dispatch(new ExpireOrderJob($order->id))->delay(now()->addMinutes($paymentTimeout + 2));
            }

            // Beri tahu Mitra tentang order baru
            broadcast(new NewOrderReceived($order));

            // Jadwalkan expire jika Mitra tidak merespons
            dispatch(new ExpireOrderJob($order->id))->delay(now()->addMinutes(
                AppSetting::getInt('partner_response_timeout_minutes', 15) + 2
            ));

            return response()->json([
                'order_code' => $order->code,
                'status' => $order->status,
                'invoice_url' => $invoiceUrl,
                'message' => $validated['payment_method'] === 'xendit'
                    ? 'Pesanan berhasil dibuat. Lanjutkan pembayaran DP.'
                    : 'Pesanan berhasil dibuat. Menunggu konfirmasi Mitra.',
            ], 201);
        });
    }

    // -------------------------------------------------------------------------
    // Daftar order Customer
    // -------------------------------------------------------------------------

    public function index(Request $request): JsonResponse
    {
        $tab = $request->query('tab', 'pending');

        $statusMap = [
            'pending' => ['waiting_payment', 'waiting_confirmation'],
            'traveling' => ['on_the_way'],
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

    public function show(Request $request, string $code): JsonResponse
    {
        $order = Order::with([
            'service', 'partner.profile', 'customer',
            'statusHistories', 'activePayment', 'refund',
            'customerProofs', 'partnerProof',
        ])->where('code', $code)->firstOrFail();

        $this->authorize('view', $order);

        $isPartner = $request->user()->id === $order->partner_id;

        // Sembunyikan alamat lengkap dari Mitra sebelum ia menerima dan setelah selesai
        $showFullAddress = ! $isPartner || in_array($order->status, ['on_the_way', 'in_progress'], true);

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

        if ($order->status !== 'waiting_payment') {
            return response()->json(['message' => 'Pesanan tidak dalam status menunggu pembayaran.'], 422);
        }

        $payment = $order->activePayment;
        if ($payment && $payment->status === 'pending' && $payment->expires_at > now()) {
            return response()->json([
                'invoice_url' => $payment->invoice_url,
                'expires_at' => $payment->expires_at,
            ]);
        }

        // Invoice sudah kedaluwarsa, buat baru
        if (! $xendit->isConfigured()) {
            return response()->json(['message' => 'Layanan pembayaran belum dikonfigurasi.'], 503);
        }

        $paymentTimeout = AppSetting::getInt('payment_timeout_minutes', 60);
        $externalId = $order->code.'-'.Str::random(8);

        $invoice = $xendit->createInvoice([
            'external_id' => $externalId,
            'amount' => $order->dp_amount,
            'description' => "DP 40% - {$order->service_title} ({$order->code})",
            'customer_name' => $request->user()->displayName(),
            'customer_email' => $request->user()->email,
            'success_redirect_url' => url("/pesanan/{$order->code}?payment=success"),
            'failure_redirect_url' => url("/pesanan/{$order->code}?payment=failed"),
            'expiry_minutes' => $paymentTimeout,
        ]);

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
                SUM(CASE WHEN status = 'on_the_way' THEN 1 ELSE 0 END) as traveling,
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
            'flagged_for_review' => $order->flagged_for_review,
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
            'maps_url' => "https://www.google.com/maps/dir/?api=1&destination={$order->location_latitude},{$order->location_longitude}",
        ];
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

        // Sudah bermetode xendit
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

        return DB::transaction(function () use ($order, $xendit, $dpAmount, $remainingAmount, $paymentTimeout, $request) {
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
                    'external_id' => $externalId,
                    'amount' => $dpAmount,
                    'description' => "DP 40% (ubah metode) - {$order->service_title} ({$order->code})",
                    'customer_name' => $request->user()->displayName(),
                    'customer_email' => $request->user()->email,
                    'success_redirect_url' => url("/pesanan/{$order->code}?payment=success"),
                    'failure_redirect_url' => url("/pesanan/{$order->code}?payment=failed"),
                    'expiry_minutes' => $paymentTimeout,
                ]);
            } catch (\RuntimeException $e) {
                // Gagal buat invoice — batalkan perubahan metode
                $order->update([
                    'payment_method' => 'cash',
                    'dp_amount' => 0,
                    'remaining_amount' => $order->total,
                    'payment_status' => 'pending',
                    'payment_deadline' => null,
                ]);

                return response()->json([
                    'message' => 'Layanan pembayaran belum dapat dihubungi. Metode tetap tunai.',
                ], 503);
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
