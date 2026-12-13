<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\Review;
use App\Models\Service;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Ulasan Customer setelah order selesai.
 *
 * Aturan:
 * - Hanya Customer pemilik order yang boleh mengulas.
 * - Order harus berstatus 'completed'.
 * - Satu order hanya bisa diulas satu kali (unique order_id di reviews).
 * - Ulasan terikat ke layanan (service_id) agar muncul di halaman katalog.
 */
class ReviewController extends Controller
{
    /**
     * Ambil ulasan untuk order tertentu (bila sudah ada).
     */
    public function show(Request $request, string $code): JsonResponse
    {
        $order = Order::where('code', $code)->firstOrFail();
        $this->authorize('view', $order);

        $review = $order->review;

        return response()->json([
            'review' => $review ? $this->format($review) : null,
            'can_review' => $this->canReview($order, $request->user()->id),
        ]);
    }

    /**
     * Customer menulis ulasan untuk order yang sudah selesai.
     */
    public function store(Request $request, string $code): JsonResponse
    {
        $validated = $request->validate([
            'rating' => ['required', 'integer', 'min:1', 'max:5'],
            'comment' => ['nullable', 'string', 'max:1000'],
        ]);

        $order = Order::with('review')->where('code', $code)->firstOrFail();
        $this->authorize('view', $order);

        $customerId = $request->user()->id;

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
            'comment' => $validated['comment'] ?? null,
        ]);

        // Perbarui agregat rating layanan
        $service = Service::find($order->service_id);
        $service?->refreshRatingAggregates();

        return response()->json([
            'review' => $this->format($review),
            'message' => 'Ulasan berhasil disimpan.',
        ], 201);
    }

    /**
     * Apakah Customer ini dapat mengulas order ini.
     */
    private function canReview(Order $order, int $userId): bool
    {
        return $order->customer_id === $userId
            && $order->status === 'completed'
            && $order->review === null;
    }

    private function format(Review $review): array
    {
        return [
            'id' => $review->id,
            'rating' => $review->rating,
            'comment' => $review->comment,
            'created_at' => $review->created_at->toISOString(),
        ];
    }
}
