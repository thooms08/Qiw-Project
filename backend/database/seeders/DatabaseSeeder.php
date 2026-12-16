<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

/**
 * Seeder utama: katalog, pertanyaan fisik, Admin, Mitra, layanan, chat, profil, dan penarikan.
 * Total akun default: 2 Mitra terverifikasi, 0 Customer, 1 Admin.
 * Pesanan TIDAK di-seed; pengujian order dilakukan lewat alur aplikasi sungguhan.
 */
class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        $this->call([
            CatalogSeeder::class,
            PhysicalQuestionSeeder::class,
            AdminSeeder::class,
            PartnerSeeder::class,
            ServiceSeeder::class,
            ReviewPhotoSeeder::class,
            ChatSeeder::class,
            ProfileSeeder::class,
            WithdrawalSeeder::class,
        ]);
    }
}
