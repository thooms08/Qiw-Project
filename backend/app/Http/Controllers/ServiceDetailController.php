<?php

namespace App\Http\Controllers;

use App\Http\Resources\ServiceResource;
use App\Models\PartnerCertificate;
use App\Models\PartnerMedia;
use App\Models\Service;
use App\Support\Geo;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Detail layanan berdasarkan slug + ulasan.
 */
class ServiceDetailController extends Controller
{
    /**
     * Detail layanan: data lengkap, galeri, profil mitra, ringkasan ulasan.
     */
    public function show(Request $request, string $slug): JsonResponse
    {
        $request->validate([
            'lat' => ['nullable', 'numeric', 'between:-90,90'],
            'lng' => ['nullable', 'numeric', 'between:-180,180'],
        ]);

        $query = Service::query()
            ->published()
            ->verifiedPartner()
            ->with([
                'partner.profile',
                'serviceType.category',
                'reviews' => fn ($r) => $r->with('user')->latest(),
            ]);

        if ($request->has('lat') && $request->has('lng')) {
            $query
                ->join('partner_profiles as pp', 'pp.user_id', '=', 'services.user_id')
                ->select('services.*')
                ->addSelect(
                    \DB::raw(Geo::haversineSql($request->float('lat'), $request->float('lng')).' as distance_km')
                );
        }

        /** @var Service|null $service */
        $service = $query->where('slug', $slug)->first();

        if (! $service) {
            return response()->json([
                'message' => 'Layanan tidak ditemukan atau sedang tidak tersedia.',
            ], 404);
        }

        // Tambah 1 view sekali per pemanggilan detail (populeritas)
        Service::withoutTouching(fn () => $service->increment('views_count'));

        $reviews = $service->relationLoaded('reviews') ? $service->reviews : collect();
        $distribution = collect([5, 4, 3, 2, 1])->mapWithKeys(fn ($star) => [
            $star => $reviews->where('rating', $star)->count(),
        ]);

        $base = (new ServiceResource($service))->toArray($request);

        $partner = $service->partner;
        $profile = $partner->profile;

        return response()->json([
            'service' => $base,
            'partner' => [
                'id' => $partner->id,
                'name' => $partner->name,
                'photo' => $profile->photo_url,
                'bio' => $profile->bio,
                'address' => $profile->address,
                'city' => $profile->city,
                'is_verified' => $profile->isVerified(),
                'completed_jobs' => $profile->completed_jobs,
                'experience_years' => $profile->experience_years,
                'media' => PartnerMedia::where('user_id', $partner->id)
                    ->orderByDesc('created_at')
                    ->get(['type', 'url', 'duration_seconds'])
                    ->map(fn ($m) => [
                        'type' => $m->type,
                        'url' => $m->url,
                        'duration_seconds' => $m->duration_seconds,
                    ]),
                'certificates' => PartnerCertificate::where('user_id', $partner->id)
                    ->get(['title', 'description'])
                    ->map(fn ($c) => [
                        'title' => $c->title,
                        'description' => $c->description,
                    ]),
            ],
            'reviews' => [
                'list' => $reviews->take(5)->map(fn ($review) => [
                    'id' => $review->id,
                    'author' => $review->user?->name ?? 'Pelanggan QIW',
                    'rating' => $review->rating,
                    'comment' => $review->comment,
                    'date' => $review->created_at->translatedFormat('d M Y'),
                ])->values(),
                'distribution' => $distribution,
                'avg' => (float) $service->rating_avg,
                'total' => $service->reviews_count,
                'total_loaded' => $reviews->count(),
            ],
        ]);
    }

    /**
     * Ulasan layanan (pagination, dipakai "muat ulasan lainnya").
     */
    public function reviews(Request $request, string $slug): JsonResponse
    {
        $service = Service::query()
            ->published()
            ->verifiedPartner()
            ->where('slug', $slug)
            ->first();

        if (! $service) {
            return response()->json(['message' => 'Layanan tidak ditemukan.'], 404);
        }

        $page = max(1, $request->integer('page', 1));
        $reviews = $service->reviews()
            ->with('user')
            ->latest()
            ->paginate(5, ['*'], 'page', $page);

        return response()->json([
            'data' => collect($reviews->items())->map(fn ($review) => [
                'id' => $review->id,
                'author' => $review->user?->name ?? 'Pelanggan QIW',
                'rating' => $review->rating,
                'comment' => $review->comment,
                'date' => $review->created_at->translatedFormat('d M Y'),
            ])->values(),
            'meta' => [
                'current_page' => $reviews->currentPage(),
                'last_page' => $reviews->lastPage(),
                'total' => $reviews->total(),
                'has_more' => $reviews->hasMorePages(),
            ],
        ]);
    }
}
