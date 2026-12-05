<?php

namespace App\Http\Controllers;

use App\Events\ConversationUpdated;
use App\Events\MessageSent;
use App\Http\Resources\ConversationResource;
use App\Http\Resources\MessageResource;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\User;
use App\Support\PhoneMasker;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Chat Customer <-> Mitra: daftar percakapan, pesan teks & foto,
 * penanda terbaca, dan penyajian gambar privat via URL signed sementara.
 *
 * Keputusan penyajian gambar: karena autentikasi memakai Bearer token
 * (tag <img> tidak bisa mengirim header), gambar disajikan lewat
 * URL bertanda tangan sementara (10 menit) yang diterbitkan hanya untuk
 * peserta percakapan. URL tidak bisa dipakai setelah kedaluwarsa.
 */
class ChatController extends Controller
{
    /**
     * Daftar percakapan milik user login, terurut terbaru, + pencarian nama.
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $search = trim((string) $request->query('q', ''));

        $conversations = Conversation::query()
            ->with([
                'customer.profile',
                'partner.profile',
                'service.serviceType',
            ])
            ->where(function ($query) use ($user) {
                $query->where('customer_id', $user->id)
                    ->orWhere('partner_id', $user->id);
            })
            ->when($search !== '', function ($query) use ($search) {
                $query->where(function ($inner) use ($search) {
                    $inner->whereHas('customer', fn ($c) => $c->where('name', 'like', "%{$search}%"))
                        ->orWhereHas('partner', fn ($p) => $p->where('name', 'like', "%{$search}%"));
                });
            })
            ->orderByDesc('last_message_at')
            ->orderByDesc('id')
            ->paginate(20);

        return response()->json([
            'data' => ConversationResource::collection($conversations->items()),
            'meta' => [
                'current_page' => $conversations->currentPage(),
                'last_page' => $conversations->lastPage(),
                'total' => $conversations->total(),
            ],
        ]);
    }

    /**
     * Buka / mulai percakapan dengan mitra (dipicu tombol "Chat Mitra"
     * di halaman detail layanan). Bila sudah ada, kembalikan yang ada.
     */
    public function start(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'partner_id' => ['required', 'integer', 'exists:users,id'],
            'service_id' => ['nullable', 'integer', 'exists:services,id'],
        ]);

        $user = $request->user();
        $partner = User::with('profile')->findOrFail($validated['partner_id']);

        if ($partner->role->value !== 'partner') {
            return response()->json([
                'message' => 'Pengguna tersebut bukan mitra.',
            ], 422);
        }

        // Mitra harus sudah terverifikasi admin (semua tingkat, tanpa pengecualian)
        if ($partner->profile?->verification_status !== 'verified') {
            return response()->json([
                'message' => 'Mitra ini belum selesai diverifikasi sehingga belum bisa dihubungi.',
            ], 422);
        }

        if ($partner->id === $user->id) {
            return response()->json([
                'message' => 'Tidak bisa memulai percakapan dengan diri sendiri.',
            ], 422);
        }

        // Cari percakapan yang sudah ada (keunikan customer_id + partner_id)
        $conversation = Conversation::query()
            ->with(['customer.profile', 'partner.profile', 'service.serviceType'])
            ->where('customer_id', $user->id)
            ->where('partner_id', $partner->id)
            ->first();

        if (! $conversation) {
            $conversation = Conversation::create([
                'customer_id' => $user->id,
                'partner_id' => $partner->id,
                'service_id' => $validated['service_id'] ?? null,
                'last_message_at' => now(),
            ]);
            $conversation->load(['customer.profile', 'partner.profile', 'service.serviceType']);
        }

        return response()->json([
            'conversation' => new ConversationResource($conversation),
        ], $conversation->wasRecentlyCreated ? 201 : 200);
    }

    /**
     * Detail percakapan: data ringkas + halaman pesan pertama.
     */
    public function show(Request $request, string $uuid): JsonResponse
    {
        $conversation = Conversation::query()
            ->with(['customer.profile', 'partner.profile', 'service.serviceType'])
            ->where('uuid', $uuid)
            ->first();

        if (! $conversation || ! $conversation->hasParticipant($request->user())) {
            return response()->json(['message' => 'Percakapan tidak ditemukan.'], 404);
        }

        return response()->json([
            'conversation' => new ConversationResource($conversation),
        ]);
    }

    /**
     * Daftar pesan dalam percakapan (pagination, termasuk pesan foto
     * dengan URL signed sementara).
     */
    public function messages(Request $request, string $uuid): JsonResponse
    {
        $conversation = Conversation::where('uuid', $uuid)->first();

        if (! $conversation || ! $conversation->hasParticipant($request->user())) {
            return response()->json(['message' => 'Percakapan tidak ditemukan.'], 404);
        }

        $page = max(1, (int) $request->query('page', '1'));
        $messages = $conversation->messages()
            ->with(['sender.profile'])
            ->orderByDesc('id')
            ->paginate(20, ['*'], 'page', $page);

        return response()->json([
            // Dibalik agar urut menaik (terbaru di bawah) tapi halaman tetap benar
            'data' => MessageResource::collection(collect($messages->items())->reverse()->values()),
            'meta' => [
                'current_page' => $messages->currentPage(),
                'last_page' => $messages->lastPage(),
                'total' => $messages->total(),
                'has_more' => $messages->currentPage() > 1,
            ],
        ]);
    }

    /**
     * Kirim pesan teks. Body dibersihkan (strip_tags) dan nomor telepon
     * disamarkan otomatis demi keamanan transaksi in-app.
     */
    public function sendText(Request $request, string $uuid): JsonResponse
    {
        $validated = $request->validate([
            'body' => ['required', 'string', 'min:1', 'max:2000'],
        ]);

        $conversation = Conversation::where('uuid', $uuid)->first();

        if (! $conversation || ! $conversation->hasParticipant($request->user())) {
            return response()->json(['message' => 'Percakapan tidak ditemukan.'], 404);
        }

        if (RateLimiter::tooManyAttempts('chat-send:'.$request->user()->id, 30)) {
            return response()->json([
                'message' => 'Terlalu banyak pesan dalam waktu singkat. Tunggu sebentar ya.',
            ], 429);
        }
        RateLimiter::hit('chat-send:'.$request->user()->id, 60);

        $cleanBody = PhoneMasker::mask(
            trim(strip_tags($validated['body']))
        );

        $message = Message::create([
            'conversation_id' => $conversation->id,
            'sender_id' => $request->user()->id,
            'type' => 'text',
            'body' => $cleanBody,
            'read_at' => null,
        ]);

        $this->syncConversation($conversation, $message, $request->user()->id);

        $message->load('sender.profile');

        return response()->json([
            'message' => (new MessageResource($message))->toArray($request),
        ], 201);
    }

    /**
     * Unggah dan kirim pesan foto.
     * Validasi isi file (bukan ekstensi), konversi ke WebP, nama acak,
     * EXIF dibuang (GD tidak menyalin EXIF), dimensi dibatasi 1280px,
     * disimpan di storage privat (bukan public).
     */
    public function sendImage(Request $request, string $uuid): JsonResponse
    {
        $request->validate([
            'image' => ['required', 'file', 'max:2048'],
        ]);

        $conversation = Conversation::where('uuid', $uuid)->first();

        if (! $conversation || ! $conversation->hasParticipant($request->user())) {
            return response()->json(['message' => 'Percakapan tidak ditemukan.'], 404);
        }

        if (RateLimiter::tooManyAttempts('chat-image:'.$request->user()->id, 10)) {
            return response()->json([
                'message' => 'Terlalu banyak unggahan dalam waktu singkat. Tunggu sebentar ya.',
            ], 429);
        }

        $file = $request->file('image');

        // Validasi isi file: deteksi tipe asli via finfo, bukan ekstensi
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->file($file->getRealPath());
        if (! in_array($mime, ['image/jpeg', 'image/png', 'image/webp', 'image/gif'], true)) {
            return response()->json([
                'message' => 'File harus berupa gambar (JPG, PNG, WebP, atau GIF).',
            ], 422);
        }

        if ($file->getSize() > 2048 * 1024) {
            return response()->json([
                'message' => 'Ukuran gambar maksimal 2 MB.',
            ], 422);
        }

        $webpPath = $this->convertToWebp($file);

        if (! $webpPath) {
            return response()->json([
                'message' => 'Gagal memproses gambar. Coba file lain ya.',
            ], 422);
        }

        RateLimiter::hit('chat-image:'.$request->user()->id, 60);

        $message = Message::create([
            'conversation_id' => $conversation->id,
            'sender_id' => $request->user()->id,
            'type' => 'image',
            'image_path' => $webpPath,
            'read_at' => null,
        ]);

        $this->syncConversation($conversation, $message, $request->user()->id);

        $message->load('sender.profile');

        return response()->json([
            'message' => (new MessageResource($message))->toArray($request),
        ], 201);
    }

    /**
     * Tandai pesan lawan bicara sebagai terbaca (semua yang belum).
     */
    public function markRead(Request $request, string $uuid): JsonResponse
    {
        $conversation = Conversation::where('uuid', $uuid)->first();

        if (! $conversation || ! $conversation->hasParticipant($request->user())) {
            return response()->json(['message' => 'Percakapan tidak ditemukan.'], 404);
        }

        $updated = $conversation->messages()
            ->where('sender_id', '!=', $request->user()->id)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        $conversation->resetUnreadFor($request->user()->id);

        return response()->json([
            'marked_read' => $updated,
            'unread_count' => 0,
        ]);
    }

    /**
     * Total pesan belum dibaca user login (untuk badge navigasi).
     */
    public function unreadCount(Request $request): JsonResponse
    {
        $user = $request->user();
        $count = Conversation::query()
            ->where(function ($query) use ($user) {
                $query->where('customer_id', $user->id)
                    ->orWhere('partner_id', $user->id);
            })
            ->selectRaw('SUM(CASE WHEN customer_id = '.(int) $user->id.' THEN customer_unread ELSE partner_unread END) as total')
            ->value('total');

        return response()->json(['unread_count' => (int) ($count ?? 0)]);
    }

    /**
     * Sajikan gambar chat lewat URL signed sementara.
     * Cek: tanda tangan valid, belum kedaluwarsa, dan pemesan pesan
     * masih login saat menerbitkan URL (otorisasi dilakukan di resource).
     */
    public function image(Request $request, Message $message)
    {
        // <img> tidak bisa membawa Bearer token — otorisasi via URL signed:
        // hanya API (untuk peserta terverifikasi) yang bisa menerbitkan
        // tautan ini, dan tautan kedaluwarsa dalam 10 menit.
        abort_unless($request->hasValidSignature(), 403, 'Tautan gambar tidak valid atau kedaluwarsa.');

        if (! $message->image_path || ! Storage::disk('local')->exists($message->image_path)) {
            return response()->json(['message' => 'Gambar tidak ditemukan.'], 404);
        }

        return response()->file(
            Storage::disk('local')->path($message->image_path),
            ['Content-Type' => 'image/webp', 'Cache-Control' => 'private, max-age=600']
        );
    }

    /**
     * Perbarui ringkasan percakapan + broadcast event realtime.
     */
    private function syncConversation(Conversation $conversation, Message $message, int $senderId): void
    {
        $conversation->update([
            'last_message_preview' => $message->previewText(),
            'last_message_type' => $message->type,
            'last_message_at' => $message->created_at,
        ]);

        $conversation->incrementUnreadFor($senderId);

        // Broadcast pesan ke channel percakapan (Pusher otomatis tidak
        // mengirim ke socket pengirim bila mereka juga subscribe —
        // frontend dedup berdasarkan id mencegah duplikat optimistis)
        broadcast(new MessageSent($message))->toOthers();

        // Broadcast pembaruan daftar percakapan + badge ke kedua peserta
        broadcast(new ConversationUpdated($conversation, $conversation->customer_id));
        broadcast(new ConversationUpdated($conversation, $conversation->partner_id));
    }

    /**
     * Konversi gambar ke WebP: buang EXIF (GD tidak menyalin metadata),
     * batasi dimensi 1280px, nama file acak, simpan di storage privat.
     */
    private function convertToWebp($file): ?string
    {
        $realPath = $file->getRealPath();
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->file($realPath);

        $image = match ($mime) {
            'image/jpeg' => @imagecreatefromjpeg($realPath),
            'image/png' => @imagecreatefrompng($realPath),
            'image/webp' => @imagecreatefromwebp($realPath),
            'image/gif' => @imagecreatefromgif($realPath),
            default => null,
        };

        if (! $image) {
            return null;
        }

        // Batasi dimensi maksimum (hemat storage, cepat dimuat)
        $maxDim = 1280;
        $width = imagesx($image);
        $height = imagesy($image);
        if ($width > $maxDim || $height > $maxDim) {
            $scale = min($maxDim / $width, $maxDim / $height);
            $newWidth = (int) round($width * $scale);
            $newHeight = (int) round($height * $scale);
            $resized = imagescale($image, $newWidth, $newHeight);
            if ($resized) {
                imagedestroy($image);
                $image = $resized;
            }
        }

        // Simpan WebP ke storage privat dengan nama acak
        $filename = 'chat-images/'.Str::random(40).'.webp';
        $storagePath = Storage::disk('local')->path($filename);
        $directory = dirname($storagePath);

        if (! is_dir($directory)) {
            mkdir($directory, 0755, true);
        }

        $success = imagewebp($image, $storagePath, 82);
        imagedestroy($image);

        return $success ? $filename : null;
    }
}
