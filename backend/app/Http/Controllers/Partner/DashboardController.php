<?php

namespace App\Http\Controllers\Partner;

use App\Http\Controllers\Controller;
use App\Http\Resources\ConversationResource;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\Service;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Ringkasan beranda Mitra: statistik layanan, status tayang, dan percakapan terbaru.
 */
class DashboardController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user()->load('partnerProfile');
        $profile = $user->partnerProfile;

        /** @var \Illuminate\Database\Eloquent\Collection<int, Service> $services */
        $services = Service::query()
            ->with('serviceType')
            ->where('user_id', $user->id)
            ->orderByDesc('is_published')
            ->orderByDesc('views_count')
            ->orderByDesc('id')
            ->get();

        $totalReviews = (int) $services->sum('reviews_count');
        $weightedRatingSum = $services->sum(fn (Service $s) => (float) $s->rating_avg * (int) $s->reviews_count);
        $ratingAvg = $totalReviews > 0 ? round($weightedRatingSum / $totalReviews, 1) : 0.0;

        $recentConversations = Conversation::query()
            ->with(['customer.profile', 'partner.profile', 'service.serviceType'])
            ->where('partner_id', $user->id)
            ->orderByDesc('last_message_at')
            ->orderByDesc('id')
            ->limit(4)
            ->get();

        $unreadMessages = Message::query()
            ->whereHas('conversation', fn ($q) => $q->where('partner_id', $user->id))
            ->where('sender_id', '!=', $user->id)
            ->whereNull('read_at')
            ->count();

        $conversationsCount = Conversation::query()
            ->where('partner_id', $user->id)
            ->count();

        return response()->json([
            'profile' => [
                'display_name' => $user->displayName(),
                'verification_status' => $profile?->verification_status ?? 'pending',
                'is_verified' => $profile?->isVerified() ?? false,
                'service_type' => $profile?->service_type,
                'city' => $profile?->city ?? $profile?->domicile_regency_name,
                'experience_years' => (int) ($profile?->experience_years ?? 0),
                'completed_jobs' => (int) ($profile?->completed_jobs ?? 0),
            ],
            'stats' => [
                'published_services' => $services->where('is_published', true)->count(),
                'total_services' => $services->count(),
                'total_views' => (int) $services->sum('views_count'),
                'rating_avg' => $ratingAvg,
                'reviews_count' => $totalReviews,
                'unread_messages' => $unreadMessages,
                'conversations_count' => $conversationsCount,
                'completed_jobs' => (int) ($profile?->completed_jobs ?? 0),
            ],
            'services' => $services->map(fn ($service) => [
                'id' => $service->id,
                'slug' => $service->slug,
                'title' => $service->title,
                'type_name' => $service->serviceType?->name,
                'area' => $service->area,
                'price_amount' => (float) $service->price_amount,
                'price_unit' => $service->price_unit,
                'is_published' => (bool) $service->is_published,
                'is_featured' => (bool) $service->is_featured,
                'rating_avg' => (float) $service->rating_avg,
                'reviews_count' => (int) $service->reviews_count,
                'views_count' => (int) $service->views_count,
                'thumbnail' => is_array($service->photos) ? ($service->photos[0] ?? null) : null,
            ])->values(),
            'recent_conversations' => ConversationResource::collection($recentConversations),
        ]);
    }

    /**
     * Ubah status tayang (aktif/nonaktif) satu layanan milik Mitra.
     */
    public function toggleService(Request $request, int $serviceId): JsonResponse
    {
        $service = Service::query()
            ->where('id', $serviceId)
            ->where('user_id', $request->user()->id)
            ->firstOrFail();

        $service->is_published = ! $service->is_published;
        $service->save();

        return response()->json([
            'id' => $service->id,
            'is_published' => (bool) $service->is_published,
            'message' => $service->is_published
                ? 'Layanan sekarang tayang di katalog.'
                : 'Layanan dinonaktifkan sementara dari katalog.',
        ]);
    }
}
