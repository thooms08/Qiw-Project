<?php

namespace App\Http\Controllers;

use App\Models\Review;
use App\Models\Service;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Daftar ulasan dan ringkasan rating untuk Mitra yang sedang login.
 * Email, telepon, dan alamat Customer tidak pernah dikembalikan.
 */
class PartnerReviewController extends Controller
{
    /**
     * Ringkasan rating seluruh layanan Mitra (rata-rata, jumlah, sebaran).
     */
    public function summary(Request $request): JsonResponse
    {
        $partnerId = $request->user()->id;

        $serviceIds = Service::where('user_id', $partnerId)->pluck('id');

        $total = Review::whereIn('service_id', $serviceIds)->count();

        if ($total === 0) {
            return response()->json([
                'avg' => null,
                'total' => 0,
                'distribution' => [5 => 0, 4 => 0, 3 => 0, 2 => 0, 1 => 0],
                'unreplied_count' => 0,
            ]);
        }

        $avg = round(
            (float) Review::whereIn('service_id', $serviceIds)->avg('rating'),
            1
        );

        $dist = Review::whereIn('service_id', $serviceIds)
            ->selectRaw('rating, COUNT(*) as cnt')
            ->groupBy('rating')
            ->pluck('cnt', 'rating')
            ->toArray();

        $distribution = [];
        for ($s = 5; $s >= 1; $s--) {
            $distribution[$s] = (int) ($dist[$s] ?? 0);
        }

        $unrepliedCount = Review::whereIn('service_id', $serviceIds)
            ->whereDoesntHave('reply')
            ->count();

        return response()->json([
            'avg' => $avg,
            'total' => $total,
            'distribution' => $distribution,
            'unreplied_count' => $unrepliedCount,
        ]);
    }

    /**
     * Daftar ulasan untuk layanan milik Mitra.
     * Filter: rating (1-5), unreplied (bool), sort, search.
     * Pagination: 15/hal.
     */
    public function index(Request $request): JsonResponse
    {
        $partnerId = $request->user()->id;

        $validated = $request->validate([
            'rating' => ['nullable', 'integer', 'between:1,5'],
            'unreplied' => ['nullable', 'boolean'],
            'sort' => ['nullable', 'in:latest,oldest,highest,lowest'],
            'q' => ['nullable', 'string', 'max:60'],
            'per_page' => ['nullable', 'integer', 'between:5,30'],
        ]);

        $serviceIds = Service::where('user_id', $partnerId)->pluck('id');

        $query = Review::with(['user:id,name,display_name,photo_path', 'service:id,title', 'reply'])
            ->whereIn('service_id', $serviceIds);

        if (! empty($validated['rating'])) {
            $query->where('rating', $validated['rating']);
        }

        if (isset($validated['unreplied']) && filter_var($validated['unreplied'], FILTER_VALIDATE_BOOLEAN)) {
            $query->whereDoesntHave('reply');
        }

        if (! empty($validated['q'])) {
            $search = '%'.trim($validated['q']).'%';
            $query->where(function ($q) use ($search): void {
                $q->whereHas('user', fn ($u) => $u->where('name', 'like', $search)
                    ->orWhere('display_name', 'like', $search))
                    ->orWhereHas('service', fn ($s) => $s->where('title', 'like', $search));
            });
        }

        $sort = $validated['sort'] ?? 'latest';
        match ($sort) {
            'oldest' => $query->oldest(),
            'highest' => $query->orderByDesc('rating')->latest(),
            'lowest' => $query->orderBy('rating')->latest(),
            default => $query->latest(),
        };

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
        $author = $review->user;
        $reply = $review->relationLoaded('reply') ? $review->reply : null;

        return [
            'id' => $review->id,
            'rating' => $review->rating,
            'comment' => $review->comment,
            'edited_at' => $review->edited_at?->toISOString(),
            'created_at' => $review->created_at?->toISOString(),
            // Nama tampilan Customer — tanpa email/telepon/alamat
            'author_name' => $author?->display_name ?? $author?->name ?? 'Pelanggan QIW',
            'author_photo' => $author?->photoUrl(),
            'service_title' => $review->service?->title,
            'reply' => $reply ? [
                'id' => $reply->id,
                'reply' => $reply->reply,
                'edited_at' => $reply->edited_at?->toISOString(),
                'created_at' => $reply->created_at?->toISOString(),
            ] : null,
        ];
    }
}
