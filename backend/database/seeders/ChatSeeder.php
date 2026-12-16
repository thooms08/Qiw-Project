<?php

namespace Database\Seeders;

use App\Models\Conversation;
use App\Models\Message;
use App\Models\Service;
use App\Models\User;
use App\Support\PhoneMasker;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/**
 * Seeder percakapan + pesan dummy untuk fitur chat.
 * Pesan foto melewati jalur penyimpanan yang sama dengan produksi:
 * digenerate lokal dengan GD, dikonversi WebP, disimpan di storage privat.
 */
class ChatSeeder extends Seeder
{
    public function run(): void
    {
        $customer1 = User::where('email', 'customer@qiw.test')->first();
        $customer2 = User::where('email', 'ratna@qiw.test')->first();
        $customer3 = User::where('email', 'dimas@qiw.test')->first();

        $slamet = User::where('email', 'slamet@qiw.test')->first();
        $hendra = User::where('email', 'hendra@qiw.test')->first();
        $dewi = User::where('email', 'dewi@qiw.test')->first();
        $agus = User::where('email', 'agus@qiw.test')->first();

        $service = Service::where('slug', 'pekerja-bangunan-rumah-2-lantai')->first();
        $acService = Service::where('slug', 'servis-ac-cuci-isi-freon')->first();
        $makeupService = Service::where('slug', 'makeup-pengantin-wisuda')->first();

        $seeded = 0;

        // Percakapan 1: Budi <-> Slamet (negosiasi proyek, sebagian belum dibaca customer)
        $seeded += $this->seedConversation($customer1, $slamet, $service, [
            ['sender' => 'customer', 'type' => 'text', 'body' => 'Halo Pak Slamet, saya lihat layanan pembangunan rumah 2 lantai. Masih tersedia minggu depan?'],
            ['sender' => 'partner', 'type' => 'text', 'body' => 'Halo Budi, tersedia kok. Rencana mulai hari apa?'],
            ['sender' => 'customer', 'type' => 'text', 'body' => 'Senin pagi kira-kira. Berapa lama untuk pembangunan dinding lantai 2?'],
            ['sender' => 'partner', 'type' => 'text', 'body' => 'Untuk dinding lantai 2 biasanya 4-5 hari kerja termasuk plester.'],
            ['sender' => 'partner', 'type' => 'image', 'body' => null], // foto pekerjaan sejenis
            ['sender' => 'customer', 'type' => 'text', 'body' => 'Wah rapi sekali hasilnya. Boleh saya minta penawaran lengkap?'],
            ['sender' => 'partner', 'type' => 'text', 'body' => 'Bisa. Nanti saya kirimkan detailnya setelah survei lokasi ya.'],
        ], unreadFor: 'customer', unreadCount: 2) ? 1 : 0;

        // Percakapan 2: Budi <-> Hendra (servis AC, sudah dibaca semua)
        $seeded += $this->seedConversation($customer1, $hendra, $acService, [
            ['sender' => 'customer', 'type' => 'text', 'body' => 'Pak Hendra, AC kamar saya kurang dingin. Mungkin perlu cuci?'],
            ['sender' => 'partner', 'type' => 'text', 'body' => 'Iya biasanya 3-6 bulan sekali perlu dicuci. Kapan bisa saya datang?'],
            ['sender' => 'customer', 'type' => 'text', 'body' => 'Besok sore kalau bisa, habis pulang kantor.'],
            ['sender' => 'partner', 'type' => 'text', 'body' => 'Siap, saya jadwalkan jam 17.00. Titik lokasinya di mana ya?'],
            ['sender' => 'customer', 'type' => 'image', 'body' => null], // foto unit AC
            ['sender' => 'partner', 'type' => 'text', 'body' => 'Baik, unitnya terlihat. Sampai besok sore.'],
        ]) ? 1 : 0;

        // Percakapan 3: Ratna <-> Dewi (makeup wisuda, 1 belum dibaca)
        $seeded += $this->seedConversation($customer2, $dewi, $makeupService, [
            ['sender' => 'customer', 'type' => 'text', 'body' => 'Halo Dewi, saya mau tanya makeup wisuda. Paket yang termasuk hair do ada?'],
            ['sender' => 'partner', 'type' => 'text', 'body' => 'Halo Ratna, ada kok. Hair do dasar sudah termasuk paket wisuda.'],
            ['sender' => 'customer', 'type' => 'text', 'body' => 'Kalau ditambah eyelash berapa ya?'],
            ['sender' => 'partner', 'type' => 'text', 'body' => 'Tambah eyelash jadi Rp 250.000 total. Bisa diskusikan lagi saat trial.'],
        ], unreadFor: 'customer', unreadCount: 1) ? 1 : 0;

        // Percakapan 4: Dimas <-> Agus (supir, semua terbaca)
        $seeded += $this->seedConversation($customer3, $agus, null, [
            ['sender' => 'customer', 'type' => 'text', 'body' => 'Pak Agus, untuk antar jemput bandara besok subuh bisa?'],
            ['sender' => 'partner', 'type' => 'text', 'body' => 'Bisa, jam berapa penerbangannya?'],
            ['sender' => 'customer', 'type' => 'text', 'body' => 'Jam 05.30, jadi jemput jam 03.30 dari rumah.'],
            ['sender' => 'partner', 'type' => 'text', 'body' => 'Siap, saya sudah catat. Mobilnya Avanza hitam.'],
        ]) ? 1 : 0;

        if ($seeded === 0) {
            $this->command?->info('Chat: dilewati (tidak ada akun customer).');

            return;
        }

        $this->command?->info("Chat: seed selesai ({$seeded} percakapan).");
    }

    /**
     * @param  User|null  $customer
     * @param  User|null  $partner
     * @param  Service|null  $service
     * @param  array<int, array{sender: string, type: string, body: string|null}>  $messages
     * @param  string|null  $unreadFor  'customer' | 'partner' | null
     */
    private function seedConversation($customer, $partner, $service, array $messages, ?string $unreadFor = null, int $unreadCount = 0): bool
    {
        if (! $customer || ! $partner) {
            return false;
        }
        // Idempoten: hapus percakapan lama pasangan ini
        $existing = Conversation::where('customer_id', $customer->id)
            ->where('partner_id', $partner->id)
            ->first();

        if ($existing) {
            $existing->messages()->delete();
            $existing->delete();
        }

        $conversation = Conversation::create([
            'uuid' => (string) Str::uuid(),
            'customer_id' => $customer->id,
            'partner_id' => $partner->id,
            'service_id' => $service?->id,
        ]);

        $lastMessage = null;
        $minutesAgo = count($messages) * 7 + 30;

        foreach ($messages as $index => $msg) {
            $senderId = $msg['sender'] === 'customer' ? $customer->id : $partner->id;

            $imagePath = null;
            if ($msg['type'] === 'image') {
                $imagePath = $this->generatePlaceholderWebp();
            }

            $lastMessage = Message::create([
                'conversation_id' => $conversation->id,
                'sender_id' => $senderId,
                'type' => $msg['type'],
                'body' => $msg['body'] !== null ? PhoneMasker::mask($msg['body']) : null,
                'image_path' => $imagePath,
                'read_at' => now()->subMinutes($minutesAgo),
                'created_at' => now()->subMinutes($minutesAgo),
                'updated_at' => now()->subMinutes($minutesAgo),
            ]);

            $minutesAgo -= 7;
        }

        // Pesan terakhir = unread jika diminta
        $conversation->update([
            'last_message_preview' => $lastMessage->previewText(),
            'last_message_type' => $lastMessage->type,
            'last_message_at' => $lastMessage->created_at,
            'customer_unread' => $unreadFor === 'customer' ? $unreadCount : 0,
            'partner_unread' => $unreadFor === 'partner' ? $unreadCount : 0,
        ]);

        if ($unreadFor) {
            // Tandai N pesan terakhir dari lawan sebagai belum terbaca
            $opposite = $unreadFor === 'customer' ? $partner->id : $customer->id;
            $conversation->messages()
                ->where('sender_id', $opposite)
                ->orderByDesc('id')
                ->limit($unreadCount)
                ->update(['read_at' => null]);
        }

        return true;
    }

    /**
     * Generate gambar placeholder lokal -> konversi WebP -> storage privat.
     * Lewat jalur yang sama dengan produksi (GD, 82% quality, nama acak).
     */
    private function generatePlaceholderWebp(): string
    {
        $image = imagecreatetruecolor(640, 480);

        // Latar lembut sesuai palet QIW (tint biru)
        imagefill($image, 0, 0, imagecolorallocate($image, 239, 245, 255));

        // Blok dekoratif (kuning + merah)
        imagefilledrectangle($image, 80, 120, 560, 360, imagecolorallocate($image, 255, 246, 233));
        imagefilledrectangle($image, 100, 140, 540, 180, imagecolorallocate($image, 229, 50, 45));
        imagefilledellipse($image, 150, 280, 80, 80, imagecolorallocate($image, 255, 198, 41));
        imagefilledrectangle($image, 250, 220, 500, 260, imagecolorallocate($image, 31, 95, 214));
        imagefilledrectangle($image, 250, 290, 420, 330, imagecolorallocate($image, 61, 61, 61));

        $filename = 'chat-images/'.Str::random(40).'.webp';
        $storagePath = storage_path('app/private/'.$filename);

        if (! is_dir(dirname($storagePath))) {
            mkdir(dirname($storagePath), 0755, true);
        }

        imagewebp($image, $storagePath, 82);
        imagedestroy($image);

        return $filename;
    }
}
