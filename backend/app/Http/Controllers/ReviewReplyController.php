<?php

namespace App\Http\Controllers;

use App\Models\Review;
use App\Models\ReviewReply;
use App\Models\UserNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;

/**
 * Balasan Mitra terhadap ulasan Customer.
 * - Satu balasan per ulasan.
 * - Hanya Mitra pemilik layanan yang diulas yang dapat membalas.
 * - Balasan dapat diedit dan dihapus (soft delete) oleh Mitra.
 * - Customer tidak dapat mengubah balasan Mitra.
 */
class ReviewReplyController extends Controller
{
    /**
     * Mitra membalas ulasan.
     * Rate limit: 20 balasan / 10 menit.
     */
    public function store(Request $request, int $reviewId): JsonResponse
    {
        $partner = $request->user();

        $throttleKey = "reply-store:{$partner->id}";
        if (RateLimiter::tooManyAttempts($throttleKey, 20)) {
            return response()->json(['message' => 'Terlalu banyak percobaan. Tunggu sebentar.'], 429);
        }

        $review = Review::with(['service', 'reply', 'user'])->findOrFail($reviewId);

        // Pastikan layanan yang diulas adalah milik Mitra ini
        if ($review->service?->user_id !== $partner->id) {
            return response()->json(['message' => 'Kamu tidak dapat membalas ulasan ini.'], 403);
        }

        // Sudah ada balasan aktif
        if ($review->reply !== null) {
            return response()->json(['message' => 'Ulasan ini sudah dibalas.'], 422);
        }

        $validated = $request->validate([
            'reply' => ['required', 'string', 'min:1', 'max:1000'],
        ]);

        $reply = ReviewReply::create([
            'review_id' => $review->id,
            'partner_id' => $partner->id,
            'reply' => strip_tags($validated['reply']),
        ]);

        RateLimiter::hit($throttleKey, 600);

        // Notifikasi ke Customer (hanya bila kelas UserNotification tersedia)
        if ($review->user_id && class_exists(UserNotification::class)) {
            try {
                UserNotification::sendTo(
                    userId: $review->user_id,
                    type: 'review_reply_received',
                    title: 'Mitra membalas ulasanmu',
                    message: 'Mitra membalas ulasan yang kamu buat. Lihat balasannya.',
                    data: ['review_id' => $review->id],
                );
            } catch (\Throwable) {
            }
        }

        return response()->json([
            'reply' => $this->format($reply),
            'message' => 'Balasan berhasil dikirim.',
        ], 201);
    }

    /**
     * Mitra mengedit balasannya.
     */
    public function update(Request $request, int $replyId): JsonResponse
    {
        $reply = ReviewReply::findOrFail($replyId);

        if ($reply->partner_id !== $request->user()->id) {
            return response()->json(['message' => 'Kamu tidak dapat mengedit balasan ini.'], 403);
        }

        $validated = $request->validate([
            'reply' => ['required', 'string', 'min:1', 'max:1000'],
        ]);

        $reply->update([
            'reply' => strip_tags($validated['reply']),
            'edited_at' => now(),
        ]);

        return response()->json([
            'reply' => $this->format($reply->fresh()),
            'message' => 'Balasan berhasil diperbarui.',
        ]);
    }

    /**
     * Mitra menghapus balasannya (soft delete).
     */
    public function destroy(Request $request, int $replyId): JsonResponse
    {
        $reply = ReviewReply::findOrFail($replyId);

        if ($reply->partner_id !== $request->user()->id) {
            return response()->json(['message' => 'Kamu tidak dapat menghapus balasan ini.'], 403);
        }

        $reply->delete();

        return response()->json(['message' => 'Balasan berhasil dihapus.']);
    }

    private function format(ReviewReply $reply): array
    {
        return [
            'id' => $reply->id,
            'reply' => $reply->reply,
            'edited_at' => $reply->edited_at?->toISOString(),
            'created_at' => $reply->created_at?->toISOString(),
        ];
    }
}
