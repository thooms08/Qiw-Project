<?php

namespace App\Http\Controllers\Partner;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\PartnerProfile;
use App\Models\PartnerRegistration;
use App\Models\Service;
use App\Models\ServiceType;
use App\Support\MediaStorage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * CRUD layanan milik Mitra yang sedang login.
 *
 * Aturan (Butir 4, 5, 6):
 * - Hanya Mitra berstatus disetujui yang dapat menambah/mengaktifkan layanan.
 * - Jenis layanan otomatis memakai jenis yang didaftarkan Mitra saat register
 *   (nilai service_type_id dari frontend diabaikan).
 * - Layanan baru langsung berstatus tayang (is_published = true) secara bawaan.
 * - Foto layanan disimpan di folder publik backend/public/uploads/services/{id}/ (WebP, maks 2 MB, maks 5 foto)
 *   tanpa membutuhkan symlink storage:link.
 * - Hapus aman: tolak bila ada pesanan aktif.
 */
class PartnerServiceController extends Controller
{
    private const MAX_PHOTOS = 5;

    private const MAX_PHOTO_MB = 2;

    /**
     * Daftar semua layanan milik Mitra beserta info jenis layanan terdaftar (hanya-baca).
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user()->load('partnerProfile');
        $registeredType = $this->resolvePartnerServiceType($user->id, $user->partnerProfile);

        /** @var \Illuminate\Database\Eloquent\Collection<int, Service> $services */
        $services = Service::with('serviceType.category')
            ->where('user_id', $user->id)
            ->withCount('reviews')
            ->orderByDesc('is_published')
            ->orderByDesc('id')
            ->get();

        return response()->json([
            'data' => $services->map(fn ($s) => $this->format($s)),
            'total' => $services->count(),
            'registered_service_type' => $registeredType ? [
                'id' => $registeredType->id,
                'name' => $registeredType->name,
                'slug' => $registeredType->slug,
                'category' => $registeredType->category?->name,
                'risk_level' => $registeredType->category?->risk_level,
            ] : null,
        ]);
    }

    /**
     * Jenis layanan terdaftar milik Mitra (hanya-baca, dipertahankan untuk kompatibilitas).
     */
    public function types(Request $request): JsonResponse
    {
        $user = $request->user()->load('partnerProfile');
        $registeredType = $this->resolvePartnerServiceType($user->id, $user->partnerProfile);

        return response()->json([
            'data' => $registeredType ? [[
                'id' => $registeredType->id,
                'name' => $registeredType->name,
                'category' => $registeredType->category?->name,
                'risk_level' => $registeredType->category?->risk_level,
            ]] : [],
            'default_service_type' => $registeredType?->name ?? $user->partnerProfile?->service_type,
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
     * Tambah layanan baru (Butir 4, 5, 6):
     * - Jenis layanan diambil dari data pendaftaran Mitra (mengabaikan input frontend).
     * - Mendukung unggah banyak foto sekaligus (photos[]) saat pembuatan.
     * - Langsung berstatus tayang (is_published = true).
     */
    public function store(Request $request): JsonResponse
    {
        $user = $request->user()->load('partnerProfile');
        $profile = $user->partnerProfile;

        if (! $profile || ! in_array($profile->verification_status, ['verified', 'approved'], true)) {
            return response()->json(['message' => 'Hanya Mitra yang sudah disetujui dapat menambah layanan.'], 403);
        }

        $serviceType = $this->resolvePartnerServiceType($user->id, $profile);
        if (! $serviceType) {
            return response()->json([
                'message' => 'Jenis pekerjaan Mitra belum tercatat di profil. Hubungi admin untuk melengkapi data pendaftaran.',
            ], 422);
        }

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:120'],
            'description' => ['required', 'string', 'max:2000'],
            'price_amount' => ['required', 'integer', 'min:1000'],
            'price_unit' => ['required', 'in:minute,hour,day'],
            'min_duration' => ['required', 'integer', 'min:1', 'max:1440'],
            'area' => ['nullable', 'string', 'max:150'],
            'photos' => ['sometimes', 'array', 'max:'.self::MAX_PHOTOS],
            'photos.*' => ['file'],
        ], [
            'title.required' => 'Nama layanan wajib diisi.',
            'title.max' => 'Nama layanan maksimal 120 karakter.',
            'description.required' => 'Deskripsi layanan wajib diisi.',
            'price_amount.required' => 'Tarif wajib diisi.',
            'price_amount.integer' => 'Tarif harus berupa angka bulat.',
            'price_amount.min' => 'Tarif minimal Rp 1.000.',
            'price_unit.required' => 'Satuan tarif wajib dipilih.',
            'min_duration.required' => 'Durasi awal pengerjaan wajib diisi.',
            'min_duration.min' => 'Durasi awal pengerjaan minimal 1.',
            'photos.max' => 'Maksimal '.self::MAX_PHOTOS.' foto per layanan.',
        ]);

        // Validasi semua foto sebelum membuat record layanan agar atomik
        $uploadedFiles = $request->file('photos', []);
        if (! is_array($uploadedFiles)) {
            $uploadedFiles = $uploadedFiles ? [$uploadedFiles] : [];
        }
        $validatedPhotos = [];
        foreach ($uploadedFiles as $idx => $file) {
            $mime = MediaStorage::detectMime($file->getRealPath());
            if (! MediaStorage::isAllowedImageMime($mime)) {
                return response()->json([
                    'message' => 'Foto ke-'.($idx + 1).' harus berupa gambar JPG, PNG, atau WebP.',
                    'errors' => ['photos' => ['Foto ke-'.($idx + 1).' harus berupa gambar JPG, PNG, atau WebP.']],
                ], 422);
            }
            if ($file->getSize() > self::MAX_PHOTO_MB * 1024 * 1024) {
                return response()->json([
                    'message' => 'Ukuran foto ke-'.($idx + 1).' maksimal '.self::MAX_PHOTO_MB.' MB.',
                    'errors' => ['photos' => ['Ukuran foto ke-'.($idx + 1).' maksimal '.self::MAX_PHOTO_MB.' MB.']],
                ], 422);
            }
            $validatedPhotos[] = ['file' => $file, 'mime' => $mime];
        }

        $slug = $this->makeSlug($validated['title']);

        $service = Service::create([
            'user_id' => $user->id,
            'service_type_id' => $serviceType->id,
            'title' => $validated['title'],
            'slug' => $slug,
            'description' => $validated['description'],
            'price_amount' => $validated['price_amount'],
            'price_unit' => $validated['price_unit'],
            'min_duration' => $validated['min_duration'],
            'area' => ($validated['area'] ?? null) ?: ($profile->domicile_regency_name ?: ($profile->ktp_regency_name ?: 'Indonesia')),
            'is_published' => true, // Butir 6: langsung tayang di katalog
        ]);

        if ($validatedPhotos !== []) {
            $photoUrls = [];
            foreach ($validatedPhotos as $item) {
                $photoUrls[] = MediaStorage::savePublicWebp(
                    $item['file']->getRealPath(),
                    $item['mime'],
                    "services/{$service->id}",
                );
            }
            $service->update(['photos' => $photoUrls]);
        }

        return response()->json([
            'service' => $this->format($service->fresh('serviceType.category')),
            'message' => 'Layanan berhasil dibuat dan langsung tayang di katalog.',
        ], 201);
    }

    /**
     * Perbarui layanan (jenis layanan tidak dapat diubah).
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $service = $this->findOwned($id, $request->user()->id);

        $validated = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:120'],
            'description' => ['sometimes', 'required', 'string', 'max:2000'],
            'price_amount' => ['sometimes', 'required', 'integer', 'min:1000'],
            'price_unit' => ['sometimes', 'required', 'in:minute,hour,day'],
            'min_duration' => ['sometimes', 'required', 'integer', 'min:1', 'max:1440'],
            'area' => ['sometimes', 'nullable', 'string', 'max:150'],
            'photos_order' => ['sometimes', 'array'],
            'photos_order.*' => ['string'],
        ], [
            'title.required' => 'Nama layanan wajib diisi.',
            'description.required' => 'Deskripsi layanan wajib diisi.',
            'price_amount.min' => 'Tarif minimal Rp 1.000.',
            'min_duration.min' => 'Durasi awal pengerjaan minimal 1.',
        ]);

        // Izinkan mengubah urutan foto (termasuk menentukan foto sampul) hanya dari foto yang sudah dimiliki
        if (isset($validated['photos_order'])) {
            $existing = array_values((array) $service->photos);
            $reordered = array_values(array_filter(
                $validated['photos_order'],
                fn (string $url) => in_array($url, $existing, true),
            ));
            if (count($reordered) === count($existing)) {
                $validated['photos'] = $reordered;
            }
            unset($validated['photos_order']);
        }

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
            ->whereIn('status', ['waiting_payment', 'waiting_confirmation', 'on_the_way', 'partner_arrived', 'waiting_duration_approval', 'in_progress'])
            ->count();

        if ($activeOrderCount > 0) {
            return response()->json([
                'message' => "Layanan tidak dapat dihapus karena masih memiliki {$activeOrderCount} pesanan aktif. Nonaktifkan layanan terlebih dahulu agar tidak menerima pesanan baru.",
                'has_active_orders' => true,
                'active_order_count' => $activeOrderCount,
            ], 422);
        }

        if (is_array($service->photos)) {
            foreach ($service->photos as $photo) {
                if (is_string($photo)) {
                    MediaStorage::deletePublic($photo);
                }
            }
        }

        $service->delete();

        return response()->json(['message' => 'Layanan berhasil dihapus.']);
    }

    /**
     * Unggah satu atau beberapa foto layanan (disimpan langsung di backend/public/uploads/services/{id}/).
     */
    public function uploadPhoto(Request $request, int $id): JsonResponse
    {
        $service = $this->findOwned($id, $request->user()->id);

        $existingPhotos = array_values((array) $service->photos);

        // Mendukung satu file ('photo') maupun banyak file sekaligus ('photos[]')
        $files = [];
        if ($request->hasFile('photos')) {
            $raw = $request->file('photos');
            $files = is_array($raw) ? $raw : [$raw];
        } elseif ($request->hasFile('photo')) {
            $files = [$request->file('photo')];
        }

        if ($files === []) {
            return response()->json([
                'message' => 'Pilih minimal satu foto untuk diunggah.',
                'errors' => ['photo' => ['Pilih minimal satu foto untuk diunggah.']],
            ], 422);
        }

        if (count($existingPhotos) + count($files) > self::MAX_PHOTOS) {
            return response()->json([
                'message' => 'Maksimal '.self::MAX_PHOTOS.' foto per layanan.',
                'errors' => ['photo' => ['Maksimal '.self::MAX_PHOTOS.' foto per layanan.']],
            ], 422);
        }

        $validated = [];
        foreach ($files as $file) {
            $mime = MediaStorage::detectMime($file->getRealPath());
            if (! MediaStorage::isAllowedImageMime($mime)) {
                return response()->json([
                    'message' => 'File harus berupa gambar JPG, PNG, atau WebP.',
                    'errors' => ['photo' => ['File harus berupa gambar JPG, PNG, atau WebP.']],
                ], 422);
            }
            if ($file->getSize() > self::MAX_PHOTO_MB * 1024 * 1024) {
                return response()->json([
                    'message' => 'Ukuran foto maksimal '.self::MAX_PHOTO_MB.' MB.',
                    'errors' => ['photo' => ['Ukuran foto maksimal '.self::MAX_PHOTO_MB.' MB.']],
                ], 422);
            }
            $validated[] = ['file' => $file, 'mime' => $mime];
        }

        foreach ($validated as $item) {
            $existingPhotos[] = MediaStorage::savePublicWebp(
                $item['file']->getRealPath(),
                $item['mime'],
                "services/{$service->id}",
            );
        }

        $service->update(['photos' => $existingPhotos]);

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

        $photos = array_values((array) $service->photos);
        $index = (int) $validated['index'];

        if (! isset($photos[$index])) {
            return response()->json(['message' => 'Indeks foto tidak valid.'], 422);
        }

        if (is_string($photos[$index])) {
            MediaStorage::deletePublic($photos[$index]);
        }

        array_splice($photos, $index, 1);
        $service->update(['photos' => array_values($photos)]);

        return response()->json(['photos' => $service->fresh()->photos]);
    }

    // -------------------------------------------------------------------------
    // Helpers privat
    // -------------------------------------------------------------------------

    private function findOwned(int $id, int $userId): Service
    {
        return Service::where('id', $id)->where('user_id', $userId)->firstOrFail();
    }

    /**
     * Tentukan jenis layanan otomatis dari pendaftaran / profil Mitra (Butir 4).
     */
    private function resolvePartnerServiceType(int $userId, ?PartnerProfile $profile): ?ServiceType
    {
        $registration = PartnerRegistration::with('serviceType.category')
            ->where('user_id', $userId)
            ->whereNotNull('service_type_id')
            ->latest('id')
            ->first();

        if ($registration?->serviceType) {
            return $registration->serviceType;
        }

        if ($profile?->service_type) {
            $byName = ServiceType::with('category')->where('name', $profile->service_type)->first();
            if ($byName) {
                return $byName;
            }
        }

        // Fallback terakhir untuk akun uji/seed yang hanya memiliki service_category_risk
        if ($profile?->service_category_risk) {
            return ServiceType::with('category')
                ->whereHas('category', fn ($q) => $q->where('risk_level', $profile->service_category_risk))
                ->orderBy('sort_order')
                ->first();
        }

        return null;
    }

    private function format(Service $service): array
    {
        return [
            'id' => $service->id,
            'slug' => $service->slug,
            'title' => $service->title,
            'description' => $service->description,
            'area' => $service->area,
            'price_amount' => (float) $service->price_amount,
            'price_unit' => $service->price_unit,
            'min_duration' => $service->min_duration,
            'photos' => array_values((array) ($service->photos ?? [])),
            'is_published' => (bool) $service->is_published,
            'rating_avg' => (float) $service->rating_avg,
            'reviews_count' => (int) $service->reviews_count,
            'views_count' => (int) $service->views_count,
            'service_type' => $service->serviceType ? [
                'id' => $service->serviceType->id,
                'name' => $service->serviceType->name,
                'slug' => $service->serviceType->slug,
                'category_risk' => $service->serviceType->category?->risk_level,
            ] : null,
        ];
    }

    private function makeSlug(string $title): string
    {
        $base = Str::slug($title) ?: 'layanan';
        $candidate = $base;
        $i = 1;
        while (Service::where('slug', $candidate)->exists()) {
            $candidate = "{$base}-{$i}";
            $i++;
        }

        return $candidate;
    }
}
