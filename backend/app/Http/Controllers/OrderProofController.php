<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\OrderProof;
use App\Services\OrderStateService;
use App\Support\MediaStorage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;

/** Unggah foto bukti (Customer & Mitra) + konfirmasi selesai Mitra. */
class OrderProofController extends Controller
{
    private const MAX_PHOTO_MB = 2;

    private const MAX_CUSTOMER_PROOFS = 10;

    // Customer: unggah foto bukti (minimal 3, maks 10)
    public function uploadCustomerProof(Request $request, string $code): JsonResponse
    {
        if (RateLimiter::tooManyAttempts('proof-upload:'.$request->user()->id, 20)) {
            return response()->json(['message' => 'Terlalu banyak unggahan. Tunggu sebentar.'], 429);
        }

        $order = Order::where('code', $code)->with('customerProofs')->firstOrFail();
        $this->authorize('uploadProof', $order);

        if ($order->customerProofs->count() >= self::MAX_CUSTOMER_PROOFS) {
            return response()->json(['message' => 'Maks '.self::MAX_CUSTOMER_PROOFS.' foto bukti.'], 422);
        }

        $request->validate(['photo' => ['required', 'file', 'max:'.(self::MAX_PHOTO_MB * 1024)]]);

        $file = $request->file('photo');
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->file($file->getRealPath());

        if (! in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)) {
            return response()->json(['message' => 'File harus berupa gambar (JPG, PNG, atau WebP).'], 422);
        }

        $path = MediaStorage::savePrivateWebp($file->getRealPath(), $mime, "order-proofs/{$order->id}/customer");

        $proof = OrderProof::create([
            'order_id' => $order->id,
            'uploaded_by' => $request->user()->id,
            'kind' => 'customer_work',
            'path' => $path,
            'mime' => 'image/webp',
            'size' => $file->getSize(),
            'latitude' => $request->input('latitude'),
            'longitude' => $request->input('longitude'),
        ]);

        $newCount = $order->customerProofs->count() + 1;

        if ($newCount >= 3) {
            $order->update(['customer_proofs_uploaded' => true]);
        }

        RateLimiter::hit('proof-upload:'.$request->user()->id, 300);

        // Jika Mitra sudah konfirmasi, cek apakah order bisa diselesaikan
        if ($order->fresh()->isBothSidesConfirmed()) {
            $stateService = app(OrderStateService::class);
            $fresh = $order->fresh();
            if ($fresh->status === 'in_progress') {
                $fresh = $stateService->transition($fresh, 'completed', $request->user()->id);
                $stateService->settle($fresh);
            }
        }

        return response()->json([
            'proof_id' => $proof->id,
            'url' => $proof->signedUrl(),
            'count' => $newCount,
            'requirement_met' => $newCount >= 3,
        ], 201);
    }

    // Mitra: unggah foto konfirmasi (1 foto Customer)
    public function uploadPartnerProof(Request $request, string $code): JsonResponse
    {
        if (RateLimiter::tooManyAttempts('proof-upload:'.$request->user()->id, 20)) {
            return response()->json(['message' => 'Terlalu banyak unggahan. Tunggu sebentar.'], 429);
        }

        $order = Order::where('code', $code)
            ->where('partner_id', $request->user()->id)
            ->firstOrFail();

        if ($order->status !== 'in_progress') {
            return response()->json(['message' => 'Pekerjaan belum dimulai.'], 422);
        }

        $request->validate(['photo' => ['required', 'file', 'max:'.(self::MAX_PHOTO_MB * 1024)]]);

        $file = $request->file('photo');
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->file($file->getRealPath());

        if (! in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)) {
            return response()->json(['message' => 'File harus berupa gambar (JPG, PNG, atau WebP).'], 422);
        }

        // Hapus foto konfirmasi lama bila ada
        $existing = $order->partnerProof()->first();
        if ($existing) {
            Storage::disk('local')->delete($existing->path);
            $existing->delete();
        }

        $path = MediaStorage::savePrivateWebp($file->getRealPath(), $mime, "order-proofs/{$order->id}/partner");

        $proof = OrderProof::create([
            'order_id' => $order->id,
            'uploaded_by' => $request->user()->id,
            'kind' => 'partner_completion',
            'path' => $path,
            'mime' => 'image/webp',
            'size' => $file->getSize(),
            'latitude' => $request->input('latitude'),
            'longitude' => $request->input('longitude'),
        ]);

        RateLimiter::hit('proof-upload:'.$request->user()->id, 300);

        return response()->json(['proof_id' => $proof->id, 'url' => $proof->signedUrl()], 201);
    }

    // Sajikan foto via signed URL
    public function serve(Request $request, int $proof): Response
    {
        abort_unless($request->hasValidSignature(), 403, 'Tautan tidak valid atau kedaluwarsa.');

        $orderProof = OrderProof::findOrFail($proof);
        $order = $orderProof->order;

        if ($request->user()?->id !== $order->customer_id && $request->user()?->id !== $order->partner_id) {
            abort(403, 'Tidak berhak melihat foto ini.');
        }

        if (! Storage::disk('local')->exists($orderProof->path)) {
            abort(404, 'Foto tidak ditemukan.');
        }

        return response()->file(
            Storage::disk('local')->path($orderProof->path),
            ['Content-Type' => 'image/webp', 'Cache-Control' => 'private, max-age=600']
        );
    }

    private function convertAndSave(string $realPath, string $mime, string $folder): string
    {
        $image = match ($mime) {
            'image/jpeg' => @imagecreatefromjpeg($realPath),
            'image/png' => @imagecreatefrompng($realPath),
            'image/webp' => @imagecreatefromwebp($realPath),
            default => null,
        };

        $filename = $folder.'/'.Str::random(40).'.webp';

        if ($image) {
            $maxDim = 1280;
            $w = imagesx($image);
            $h = imagesy($image);
            if ($w > $maxDim || $h > $maxDim) {
                $scale = min($maxDim / $w, $maxDim / $h);
                $resized = imagescale($image, (int) round($w * $scale), (int) round($h * $scale));
                if ($resized) {
                    imagedestroy($image);
                    $image = $resized;
                }
            }
            $fullPath = Storage::disk('local')->path($filename);
            $dir = dirname($fullPath);
            if (! is_dir($dir)) {
                mkdir($dir, 0755, true);
            }
            imagewebp($image, $fullPath, 82);
            imagedestroy($image);
        } else {
            Storage::disk('local')->put($filename, file_get_contents($realPath));
        }

        return $filename;
    }
}
