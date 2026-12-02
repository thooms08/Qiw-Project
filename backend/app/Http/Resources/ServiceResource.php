<?php

namespace App\Http\Resources;

use App\Models\Service;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Transformer layanan untuk kartu katalog & pencarian.
 *
 * @property Service $resource
 */
class ServiceResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $rates = $this->priceRates();
        $partner = $this->partner;
        $profile = $partner?->profile;
        $type = $this->serviceType;
        $category = $type?->category;

        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'title' => $this->title,
            'description' => $this->description,
            'area' => $this->area,
            'photo' => $this->photos[0] ?? null,
            'photos' => $this->photos ?? [],
            'video_url' => $this->video_url,
            'price' => [
                'base_amount' => (int) round($this->price_amount),
                'base_unit' => $this->price_unit,
                'min_duration' => $this->min_duration,
                'per_minute' => $rates['minute'],
                'per_hour' => $rates['hour'],
                'per_day' => $rates['day'],
            ],
            'rating' => [
                'avg' => (float) $this->rating_avg,
                'reviews' => $this->reviews_count,
            ],
            'views' => $this->views_count,
            'is_featured' => $this->is_featured,
            'category' => [
                'name' => $category?->name,
                'slug' => $category?->slug,
                'risk_level' => $category?->risk_level,
            ],
            'type' => [
                'name' => $type?->name,
                'slug' => $type?->slug,
                'icon' => $type?->icon,
            ],
            'partner' => [
                'id' => $partner?->id,
                'name' => $partner?->name,
                'photo' => $profile?->photo_url,
                'is_verified' => $profile?->isVerified() ?? false,
                'completed_jobs' => $profile?->completed_jobs ?? 0,
                'experience_years' => $profile?->experience_years ?? 0,
                'city' => $profile?->city,
                'latitude' => $profile?->latitude,
                'longitude' => $profile?->longitude,
            ],
            'distance_km' => isset($this->distance_km) ? round((float) $this->distance_km, 1) : null,
        ];
    }
}
