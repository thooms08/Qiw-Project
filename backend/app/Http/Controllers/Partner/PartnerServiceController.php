<?php

namespace App\Http\Controllers\Partner;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Service;
use App\Models\ServiceType;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * CRUD layanan milik Mitra yang sedang login.
 *
 * Aturan:
 * - Hanya Mitra berstatus disetujui yang dapat menambah/mengaktifkan layanan.
 * - Jenis layanan harus sesuai dengan jenis pekerjaan Mitra yang terdaftar.
 * - Slug dibuat otomatis dari judul + ID unik dan tidak berubah bila nama diubah.
 * - Hapus aman: tolak bila ada pesanan aktif; gunakan soft delete bila perlu.
 * - Foto maks 2 MB, dikonversi WebP, nama acak.
 * - Layanan nonaktif tidak tampil di katalog.
 */
class PartnerServiceController extends Controller
{
    private const MAX_PHOTOS = 5;
    private const MAX_PHOTO_MB = 2;

    /**
     * Daftar semua layanan milik Mitra (tanpa batas, untuk halaman kelola).
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        $services = Service::with('serviceType.category')
            ->where('user_id', $user->id)
            ->withCount('reviews')
            ->orderByDesc('is_published')
            ->orderByDesc('id')
            ->get();

        return response()->json([
            'data' => $services->map(fn (Service $s) => $this->format($s)),
            'total' => $services->count(),
        ]);
    }

    /**
     * Daftar jenis layanan yang boleh dipilih Mitra (sesuai tingkat risiko terdaftar).
     */
    public function types(Request $request): JsonResponse
    {
        $profile = $request->user()->partnerProfile;

        $types = ServiceType::with('category')
            ->orderBy('sort_order')
            ->get()
            ->filter(fn (ServiceType $t) => $this->typeAllowedForPartner($t, $profile))
            ->map(fn (ServiceType $t) => [
                'id' => $t->id,
                'name' => $t->name,
                'category' => $t->category?->name,
                'risk_level' => $t->category?->risk_level,
            ])
            ->values();

        return response()->json([
            'data' => $types,
            'default_service_type' => $profile?->service_type,
        ]);
    }

    /**
     * Detail satu layanan.
     */
    public function show(int $id, Request $request): JsonResponse
    {
        $service = $this->findOwned($id, $request->user()->id);

        return response()->json(['service' => $this->format($service->load('serviceType.category'))]);
    }

    /**
     * Tambah layanan baru.
     */
    public function store(Request $request): JsonResponse
    {
        $user = $request->user()->load('partnerProfile');
        $profile = $user->partnerProfile;

        // Hanya Mitra terverifikasi
        if (! $profile || ! in_array($profile->verification_status, ['verified', 'approved'], true)) {
            return response()->json(['message' => 'Hanya Mitra yang sudah disetujui dapat menambah layanan.'], 403);
        }

        $validated = $request->validate([
            'title'       => ['required', 'string', 'max:120'],
            'description' => ['required', 'string', 'max:2000'],
            'service_type_id' => ['required', 'integer', 'exists:service_types,id'],
            'price_amount'=> ['required', 'integer', 'min:1000'],
            'price_unit'  => ['required', 'in:minute,hour,day'],
            'min_duration'=> ['required', 'integer', 'min:1', 'max:1440'],
            'area'        => ['nullable', 'string', 'max:150'],
        ]);

        // Jenis layanan harus ada di kategori yang sesuai tingkat risiko Mitra
        $serviceType = ServiceType::with('category')->find($validated['service_type_id']);
        if (! $this->typeAllowedForPartner($serviceType, $profile)) {
            return response()->json(['message' => 'Jenis layanan tidak sesuai dengan tingkat pekerjaan yang terdaftar.'], 422);
        }

        $slug = $this->makeSlug($validated['title']);

        $service = Service::create([
            'user_id'        => $user->id,
            'service_type_id'=> $validated['service_type_id'],
            'title'          => $validated['title'],
            'slug'           => $slug,
            'description'    => $validated['description'],
            'price_amount'   => $validated['price_amount'],
            'price_unit'     => $validated['price_unit'],
            'min_duration'   => $validated['min_duration'],
            'area'           => $validated['area'] ?? ($profile->domicile_regency_name ?: ($profile->ktp_regency_name ?: 'Indonesia')),
            'is_published'   => false, // selalu nonaktif dulu
        ]);

        return response()->json([
            'service' => $this->format($service->load('serviceType.category')),
            'message' => 'Layanan berhasil dibuat. Aktifkan untuk tampil di katalog.',
        ], 201);
    }

    /**
     * Perbarui layanan.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $service = $this->findOwned($id, $request->user()->id);

        $validated = $request->validate([
            'title'       => ['sometimes', 'string', 'max:120'],
            'description' => ['sometimes', 'string', 'max:2000'],
            'price_amount'=> ['sometimes', 'integer', 'min:1000'],
            'price_unit'  => ['sometimes', 'in:minute,hour,day'],
            'min_duration'=> ['sometimes', 'integer', 'min:1', 'max:1440'],
            'area'        => ['sometimes', 'nullable', 'string', 'max:150'],
        ]);

        $service->update($validated);

        return response()->json([
            'service' => $this->format($service->fresh('serviceType.category')),
            'message' => 'Layanan berhasil diperbarui.',
        ]);
    }

    /**
     * Hapus layanan (aman: tolak bila ada pesanan aktif).
     */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $service = $this->findOwned($id, $request->user()->id);

        $activeOrderCount = Order::where('service_id', $service->id)
            ->whereIn('status', ['waiting_payment', 'waiting_confirmation', 'on_the_way', 'partner_arrived', 'in_progress'])
            ->count();

        if ($activeOrderCount > 0) {
            return response()->json([
                'message' => "Layanan tidak dapat dihapus karena masih memiliki {$activeOrderCount} pesanan aktif. Nonaktifkan layanan terlebih dahulu agar tidak menerima pesanan baru.",
                'has_active_orders' => true,
                'active_order_count' => $activeOrderCount,
            ], 422);
        }

        // Hapus foto dari storage
        if (is_array($service->photos)) {
            foreach ($service->photos as $photo) {
                $path = $this->photoUrlToPath($photo);
                if ($path && Storage::disk('public')->exists($path)) {
                    Storage::disk('public')->delete($path);
                }
            }
        }

        $service->delete();

        return response()->json(['message' => 'Layanan berhasil dihapus.']);
    }

    /**
     * Unggah satu foto layanan.
     */
    public function uploadPhoto(Request $request, int $id): JsonResponse
    {
        $service = $this->findOwned($id, $request->user()->id);

        if (count((array) $service->photos) >= self::MAX_PHOTOS) {
            return response()->json(['message' => 'Maks. '.self::MAX_PHOTOS.' foto per layanan.'], 422);
        }

        $request->validate([
            'photo' => ['required', 'file'],
        ]);

        $file = $request->file('photo');
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->file($file->getRealPath());
        if (! in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)) {
            return response()->json(['message' => 'File harus berupa gambar JPG, PNG, atau WebP.'], 422);
        }
        if ($file->getSize() > self::MAX_PHOTO_MB * 1024 * 1024) {
            return response()->json(['message' => 'Ukuran foto maksimal '.self::MAX_PHOTO_MB.' MB.'], 422);
        }

        $filename = Str::random(40).'.webp';
        $path = "service-photos/{$service->id}/{$filename}";
        $this->saveAsWebp($file->getRealPath(), $mime, $path);

        $photos = (array) $service->photos;
        $photos[] = Storage::disk('public')->url($path);
        $service->update(['photos' => $photos]);

        return response()->json([
            'photos' => $service->fresh()->photos,
            'message' => 'Foto berhasil diunggah.',
        ]);
    }

    /**
     * Hapus satu foto layanan berdasarkan index.
     */
    public function deletePhoto(Request $request, int $id): JsonResponse
    {
        $service = $this->findOwned($id, $request->user()->id);

        $validated = $request->validate([
            'index' => ['required', 'integer', 'min:0'],
        ]);

        $photos = (array) $service->photos;
        $index = (int) $validated['index'];

        if (! isset($photos[$index])) {
            return response()->json(['message' => 'Indeks foto tidak valid.'], 422);
        }

        $path = $this->photoUrlToPath($photos[$index]);
        if ($path && Storage::disk('public')->exists($path)) {
            Storage::disk('public')->delete($path);
        }

        array_splice($photos, $index, 1);
        $service->update(['photos' => array_values($photos)]);

        return response()->json(['photos' => $service->fresh()->photos]);
    }

    // ─── Helpers privat ───────────────────────────────────────────────────────

    private function findOwned(int $id, int $userId): Service
    {
        return Service::where('id', $id)->where('user_id', $userId)->firstOrFail();
    }

    private function format(Service $service): array
    {
        return [
            'id'           => $service->id,
            'slug'         => $service->slug,
            'title'        => $service->title,
            'description'  => $service->description,
            'area'         => $service->area,
            'price_amount' => (float) $service->price_amount,
            'price_unit'   => $service->price_unit,
            'min_duration' => $service->min_duration,
            'photos'       => $service->photos ?? [],
            'is_published' => (bool) $service->is_published,
            'rating_avg'   => (float) $service->rating_avg,
            'reviews_count'=> (int) $service->reviews_count,
            'views_count'  => (int) $service->views_count,
            'service_type' => $service->serviceType ? [
                'id'   => $service->serviceType->id,
                'name' => $service->serviceType->name,
                'slug' => $service->serviceType->slug,
                'category_risk' => $service->serviceType->category?->risk_level,
            ] : null,
        ];
    }

    private function typeAllowedForPartner(?ServiceType $type, mixed $profile): bool
    {
        if (! $type || ! $profile) {
            return false;
        }
        // Risiko kategori layanan harus sesuai atau di bawah risiko yang terdaftar Mitra
        $riskOrder = ['low' => 1, 'medium' => 2, 'high' => 3];
        $partnerRisk = $profile->service_category_risk ?? 'low';
        $typeRisk = $type->category?->risk_level ?? 'low';

        return ($riskOrder[$typeRisk] ?? 1) <= ($riskOrder[$partnerRisk] ?? 1);
    }

    private function makeSlug(string $title): string
    {
        $base = Str::slug($title);
        $candidate = $base;
        $i = 1;
        while (Service::where('slug', $candidate)->exists()) {
            $candidate = "{$base}-{$i}";
            $i++;
        }

        return $candidate;
    }

    private function photoUrlToPath(string $url): ?string
    {
        $publicPath = Storage::disk('public')->path('');
        $urlPrefix = Storage::disk('public')->url('');
        if (str_starts_with($url, $urlPrefix)) {
            return ltrim(substr($url, strlen($urlPrefix)), '/');
        }

        return null;
    }

    private function saveAsWebp(string $realPath, string $mime, string $storagePath): void
    {
        $image = match ($mime) {
            'image/jpeg' => @imagecreatefromjpeg($realPath),
            'image/png'  => @imagecreatefrompng($realPath),
            'image/webp' => @imagecreatefromwebp($realPath),
            default      => null,
        };

        if (! $image) {
            Storage::disk('public')->put($storagePath, file_get_contents($realPath));

            return;
        }

        $maxPx = 1280;
        $origW = imagesx($image);
        $origH = imagesy($image);
        if ($origW > $maxPx) {
            $newH = (int) round($origH * $maxPx / $origW);
            $resized = imagecreatetruecolor($maxPx, $newH);
            imagecopyresampled($resized, $image, 0, 0, 0, 0, $maxPx, $newH, $origW, $origH);
            imagedestroy($image);
            $image = $resized;
        }

        ob_start();
        imagewebp($image, null, 85);
        $data = ob_get_clean();
        imagedestroy($image);

        Storage::disk('public')->put($storagePath, $data);
    }
}
