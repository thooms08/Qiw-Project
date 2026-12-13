<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

/**
 * Seeder utama: katalog, Mitra, layanan, chat, pertanyaan fisik, profil, penarikan, Admin.
 * Pesanan TIDAK di-seed — pengujian order dilakukan lewat alur aplikasi sungguhan.
 */
class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        $this->call([
            CatalogSeeder::class,
            PartnerSeeder::class,
            ServiceSeeder::class,
            ReviewPhotoSeeder::class,
            ChatSeeder::class,
            PhysicalQuestionSeeder::class,
        ]);

        $this->call([ProfileSeeder::class]);

        $this->call([WithdrawalSeeder::class]);
        $this->call([AdminSeeder::class]);
    }
}
