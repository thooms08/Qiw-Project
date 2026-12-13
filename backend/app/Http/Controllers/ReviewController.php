<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\Review;
use App\Models\Service;
use App\Models\UserNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;

/**
 * Ulasan Customer setelah order selesai.
 *
 * Aturan:
 * - Hanya Customer pemilik order yang boleh mengulas.
 * - Order harus berstatus 'completed'.
 * - Satu order hanya bisa diulas satu kali (unique order_id di reviews).
 * - Customer boleh edit dan hapus ulasannya (soft delete).
 * - Mitra tidak dapat mengubah ulasan Customer.
 */
class ReviewController extends Controller
{
    /**
     * Ambil ulasan untuk order tertentu (bila sudah ada).
     */
    public function show(Request $request, string $code): JsonResponse
    {
        $order = Order::with(['review.reply'])->where('code', $code)->firstOrFail();
        $this->authorize('view', $order);

        $review = $order->review;

        return response()->json([
            'review' => $review ? $this->format($review) : null,
            'can_review' => $this->canReview($order, $request->user()->id),
        ]);
    }

    /**
     * Customer menulis ulasan untuk order yang sudah selesai.
     * Rate limit: 10 ulasan / 10 menit per pengguna.
     */
    public function store(Request $request, string $code): JsonResponse
    {
        $customerId = $request->user()->id;

        $throttleKey = "review-store:{$customerId}";
        if (RateLimiter::tooManyAttempts($throttleKey, 10)) {
            return response()->json(['message' => 'Terlalu banyak percobaan. Tunggu sebentar.'], 429);
        }

        $validated = $request->validate([
            'rating' => ['required', 'integer', 'min:1', 'max:5'],
            'comment' => ['nullable', 'string', 'max:1000'],
        ]);

        $order = Order::with('review')->where('code', $code)->firstOrFail();
        $this->authorize('view', $order);

        if ($order->customer_id !== $customerId) {
            return response()->json(['message' => 'Hanya Customer pemilik pesanan yang dapat memberi ulasan.'], 403);
        }

        if ($order->status !== 'completed') {
            return response()->json(['message' => 'Ulasan hanya dapat diberikan setelah pesanan selesai.'], 422);
        }

        if ($order->review !== null) {
            return response()->json(['message' => 'Kamu sudah memberi ulasan untuk pesanan ini.'], 422);
        }

        $review = Review::create([
            'service_id' => $order->service_id,
            'user_id' => $customerId,
            'order_id' => $order->id,
            'rating' => $validated['rating'],
            'comment' => isset($validated['comment']) ? strip_tags($validated['comment']) : null,
        ]);

        $service = Service::find($order->service_id);
        $service?->refreshRatingAggregates();

        RateLimiter::hit($throttleKey, 600);

        // Notifikasi ke Mitra (hanya bila kelas UserNotification tersedia)
        if ($order->partner_id && class_exists(UserNotification::class)) {
            try {
                UserNotification::sendTo(
                    userId: $order->partner_id,
                    type: 'review_received',
                    title: 'Ulasan baru diterima',
                    message: 'Customer memberikan '.str_repeat('★', $validated['rating']).' untuk layanan kamu.',
                    data: ['order_code' => $order->code, 'rating' => $validated['rating']],
                );
            } catch (\Throwable) {
            }
        }

        return response()->json([
            'review' => $this->format($review),
            'message' => 'Ulasan berhasil disimpan.',
        ], 201);
    }

    /**
     * Customer mengedit ulasannya.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $review = Review::findOrFail($id);

        if ($review->user_id !== $request->user()->id) {
            return response()->json(['message' => 'Kamu tidak dapat mengedit ulasan ini.'], 403);
        }

        $validated = $request->validate([
            'rating' => ['required', 'integer', 'min:1', 'max:5'],
            'comment' => ['nullable', 'string', 'max:1000'],
        ]);

        $review->update([
            'rating' => $validated['rating'],
            'comment' => isset($validated['comment']) ? strip_tags($validated['comment']) : null,
            'edited_at' => now(),
        ]);

        $service = Service::find($review->service_id);
        $service?->refreshRatingAggregates();

        return response()->json([
            'review' => $this->format($review->fresh('reply')),
            'message' => 'Ulasan berhasil diperbarui.',
        ]);
    }

    /**
     * Customer menghapus ulasannya (soft delete).
     */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $review = Review::findOrFail($id);

        if ($review->user_id !== $request->user()->id) {
            return response()->json(['message' => 'Kamu tidak dapat menghapus ulasan ini.'], 403);
        }

        $review->delete(); // soft delete

        $service = Service::find($review->service_id);
        $service?->refreshRatingAggregates();

        return response()->json(['message' => 'Ulasan berhasil dihapus.']);
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    private function canReview(Order $order, int $userId): bool
    {
        return $order->customer_id === $userId
            && $order->status === 'completed'
            && $order->review === null;
    }

    public function format(Review $review): array
    {
        $reply = $review->relationLoaded('reply') ? $review->reply : null;

        return [
            'id' => $review->id,
            'rating' => $review->rating,
            'comment' => $review->comment,
            'edited_at' => $review->edited_at?->toISOString(),
            'created_at' => $review->created_at?->toISOString(),
            'reply' => $reply ? [
                'id' => $reply->id,
                'reply' => $reply->reply,
                'edited_at' => $reply->edited_at?->toISOString(),
                'created_at' => $reply->created_at?->toISOString(),
            ] : null,
        ];
    }
}
