<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\Review;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Daftar ulasan Customer:
 *   - Pesanan selesai yang belum diulas ("Belum Diulas")
 *   - Riwayat ulasan yang sudah dibuat ("Ulasan Saya")
 */
class CustomerReviewController extends Controller
{
    /**
     * Pesanan yang sudah selesai tetapi belum diulas oleh Customer ini.
     * Paginasi 10/hal, terbaru dulu.
     */
    public function pending(Request $request): JsonResponse
    {
        $customerId = $request->user()->id;

        $orders = Order::where('customer_id', $customerId)
            ->where('status', 'completed')
            ->whereDoesntHave('review')
            ->with(['service:id,title,slug,rating_avg,reviews_count', 'partner:id,name,display_name,photo_path'])
            ->latest()
            ->paginate(10)
            ->withQueryString();

        return response()->json([
            'data' => collect($orders->items())->map(fn (Order $o) => [
                'order_code' => $o->code,
                'service_title' => $o->service_title,
                'service_slug' => $o->service?->slug,
                'partner_name' => $o->partner?->display_name ?? $o->partner?->name,
                'partner_photo' => $o->partner?->photoUrl(),
                'completed_at' => $o->updated_at?->toISOString(),
            ])->values(),
            'meta' => [
                'current_page' => $orders->currentPage(),
                'last_page' => $orders->lastPage(),
                'per_page' => $orders->perPage(),
                'total' => $orders->total(),
            ],
        ]);
    }

    /**
     * Riwayat ulasan Customer beserta filter, urutan, dan pagination.
     */
    public function index(Request $request): JsonResponse
    {
        $customerId = $request->user()->id;

        $validated = $request->validate([
            'rating' => ['nullable', 'integer', 'between:1,5'],
            'sort' => ['nullable', 'in:latest,oldest'],
            'q' => ['nullable', 'string', 'max:60'],
            'per_page' => ['nullable', 'integer', 'between:5,30'],
        ]);

        $query = Review::with(['service:id,title,slug', 'reply'])
            ->where('user_id', $customerId);

        if (! empty($validated['rating'])) {
            $query->where('rating', $validated['rating']);
        }

        if (! empty($validated['q'])) {
            $search = '%'.trim($validated['q']).'%';
            $query->whereHas('service', fn ($q) => $q->where('title', 'like', $search));
        }

        $sort = $validated['sort'] ?? 'latest';
        $sort === 'oldest' ? $query->oldest() : $query->latest();

        $perPage = (int) ($validated['per_page'] ?? 15);
        $paginated = $query->paginate($perPage)->withQueryString();

        return response()->json([
            'data' => collect($paginated->items())->map(fn (Review $r) => $this->format($r))->values(),
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
            ],
        ]);
    }

    // -------------------------------------------------------------------------

    private function format(Review $review): array
    {
        $reply = $review->relationLoaded('reply') ? $review->reply : null;

        return [
            'id' => $review->id,
            'rating' => $review->rating,
            'comment' => $review->comment,
            'edited_at' => $review->edited_at?->toISOString(),
            'created_at' => $review->created_at?->toISOString(),
            'service_title' => $review->service?->title,
            'service_slug' => $review->service?->slug,
            'order_code' => $review->order?->code ?? null,
            'reply' => $reply ? [
                'id' => $reply->id,
                'reply' => $reply->reply,
                'edited_at' => $reply->edited_at?->toISOString(),
                'created_at' => $reply->created_at?->toISOString(),
            ] : null,
        ];
    }
}
