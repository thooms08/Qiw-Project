<?php

namespace App\Http\Controllers;

use App\Http\Resources\ServiceResource;
use App\Models\Category;
use App\Models\Service;
use App\Support\Geo;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Katalog layanan: beranda, daftar, pencarian.
 * Semua endpoint publik (data katalog memang terbuka untuk customer).
 */
class CatalogController extends Controller
{
    /**
     * Data beranda: kategori + jenis layanan, unggulan, populer, terdekat.
     * lat/lng opsional dari frontend (geolocation customer).
     */
    public function home(Request $request): JsonResponse
    {
        $request->validate([
            'lat' => ['nullable', 'numeric', 'between:-90,90'],
            'lng' => ['nullable', 'numeric', 'between:-180,180'],
        ]);

        $lat = $request->float('lat');
        $lng = $request->float('lng');
        $hasCoords = $request->has('lat') && $request->has('lng');

        $categories = Category::query()
            ->with(['serviceTypes' => fn ($q) => $q->active()->orderBy('sort_order')->orderBy('name')])
            ->orderBy('sort_order')
            ->get();

        $baseQuery = fn () => Service::query()
            ->published()
            ->verifiedPartner()
            ->whereHas('serviceType', fn ($q) => $q->active())
            ->with(['partner.profile', 'serviceType.category']);

        $featured = (clone $baseQuery())
            ->where('is_featured', true)
            ->orderByDesc('rating_avg')
            ->limit(6)
            ->get();

        $popular = (clone $baseQuery())
            ->orderByDesc('views_count')
            ->orderByDesc('rating_avg')
            ->limit(6)
            ->get();

        $nearest = collect();
        if ($hasCoords) {
            $nearest = $this->addDistance(
                (clone $baseQuery())->reorder(),
                $lat,
                $lng
            )
                ->orderBy('distance_km')
                ->limit(6)
                ->get();
        }

        return response()->json([
            'categories' => $categories->map(fn ($category) => [
                'name' => $category->name,
                'slug' => $category->slug,
                'description' => $category->description,
                'risk_level' => $category->risk_level,
                'icon' => $category->serviceTypes->first()?->icon ?? 'briefcase',
                'types' => $category->serviceTypes->map(fn ($type) => [
                    'name' => $type->name,
                    'slug' => $type->slug,
                    'icon' => $type->icon,
                ])->values(),
            ]),
            'featured' => ServiceResource::collection($featured),
            'popular' => ServiceResource::collection($popular),
            'nearest' => $hasCoords ? ServiceResource::collection($nearest) : null,
        ]);
    }

    /**
     * Daftar katalog dengan filter, urutan, dan pagination.
     * Dipakai juga oleh halaman pencarian (param q).
     */
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'q' => ['nullable', 'string', 'max:120'],
            'category' => ['nullable', 'string', 'max:100'],
            'type' => ['nullable', 'string', 'max:100'],
            'lat' => ['nullable', 'numeric', 'between:-90,90'],
            'lng' => ['nullable', 'numeric', 'between:-180,180'],
            'distance' => ['nullable', 'numeric', 'between:0.5,100'],
            'price_min' => ['nullable', 'numeric', 'min:0'],
            'price_max' => ['nullable', 'numeric', 'min:0', 'gte:price_min'],
            'rating' => ['nullable', 'numeric', 'between:1,5'],
            'sort' => ['nullable', 'in:nearest,cheapest,rating,popular'],
            'per_page' => ['nullable', 'integer', 'between:1,24'],
        ]);

        $perPage = (int) ($validated['per_page'] ?? 9);
        $sort = $validated['sort'] ?? 'popular';
        $hasCoords = isset($validated['lat'], $validated['lng']);
        $lat = (float) ($validated['lat'] ?? 0);
        $lng = (float) ($validated['lng'] ?? 0);

        $query = Service::query()
            ->published()
            ->verifiedPartner()
            ->whereHas('serviceType', fn ($q) => $q->active())
            ->with(['partner.profile', 'serviceType.category']);

        // Pencarian kata kunci di banyak kolom yang relevan
        if (! empty($validated['q'])) {
            $q = trim((string) $validated['q']);
            $query->where(function ($inner) use ($q) {
                $inner->where('services.title', 'like', "%{$q}%")
                    ->orWhere('services.description', 'like', "%{$q}%")
                    ->orWhereHas('serviceType', function ($t) use ($q): void {
                        $t->where('name', 'like', "%{$q}%");
                    })
                    ->orWhereHas('serviceType.category', function ($c) use ($q): void {
                        $c->where('name', 'like', "%{$q}%");
                    })
                    ->orWhereHas('partner', function ($p) use ($q): void {
                        $p->where('name', 'like', "%{$q}%");
                    });
            });
        }

        if (! empty($validated['category'])) {
            $query->whereHas('serviceType.category', fn ($c) => $c->where('slug', $validated['category']));
        }

        if (! empty($validated['type'])) {
            // Kompatibilitas slug lama agar tautan/bookmark lama tetap berjalan (Butir 1)
            $typeSlug = $validated['type'] === 'teknologi-pemrograman'
                ? 'teknologi-manufaktur'
                : $validated['type'];
            $query->whereHas('serviceType', fn ($t) => $t->active()->where('slug', $typeSlug));
        }

        // Tarif disamakan ke setara per jam agar filter harga adil antar satuan
        $hourlySql = "CASE services.price_unit
            WHEN 'minute' THEN services.price_amount * 60
            WHEN 'day' THEN services.price_amount / 24
            ELSE services.price_amount END";

        if (isset($validated['price_min'], $validated['price_max'])) {
            $query->whereBetween(
                DB::raw($hourlySql),
                [(float) $validated['price_min'], (float) $validated['price_max']]
            );
        } elseif (isset($validated['price_min'])) {
            $query->where(DB::raw($hourlySql), '>=', (float) $validated['price_min']);
        } elseif (isset($validated['price_max'])) {
            $query->where(DB::raw($hourlySql), '<=', (float) $validated['price_max']);
        }

        if (! empty($validated['rating'])) {
            $query->where('rating_avg', '>=', (float) $validated['rating'])->where('reviews_count', '>', 0);
        }

        // Jarak (hanya bila koordinat dikirim)
        if ($hasCoords) {
            $this->addDistance($query, $lat, $lng);
            if (! empty($validated['distance'])) {
                // Pakai ekspresi mentah, bukan alias, agar query hitung pagination tetap valid
                $query->whereRaw(Geo::haversineSql($lat, $lng).' <= ?', [(float) $validated['distance']]);
            }
        }

        // Pengurutan
        match ($sort) {
            'nearest' => $hasCoords
                ? $query->orderBy('distance_km')
                : $query->orderByDesc('views_count'),
            'cheapest' => $query->orderByRaw("{$hourlySql} asc"),
            'rating' => $query->orderByDesc('rating_avg')->orderByDesc('reviews_count'),
            default => $query->orderByDesc('views_count')->orderByDesc('rating_avg'),
        };

        $services = $query->paginate($perPage)->withQueryString();

        return response()->json([
            'data' => ServiceResource::collection($services->items()),
            'meta' => [
                'current_page' => $services->currentPage(),
                'last_page' => $services->lastPage(),
                'per_page' => $services->perPage(),
                'total' => $services->total(),
                'has_more' => $services->hasMorePages(),
            ],
            'has_coords' => $hasCoords,
        ]);
    }

    /**
     * Tambahkan kolom jarak (km) dari koordinat customer ke koordinat mitra.
     * Join ke partner_profiles dengan alias pp sesuai ekspresi haversine.
     *
     * @param  Builder|\Illuminate\Database\Query\Builder  $query
     */
    private function addDistance($query, float $lat, float $lng)
    {
        return $query
            ->join('partner_profiles as pp', 'pp.user_id', '=', 'services.user_id')
            ->select('services.*')
            ->addSelect(DB::raw(Geo::haversineSql($lat, $lng).' as distance_km'));
    }
}
