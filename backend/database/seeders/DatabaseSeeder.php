<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

/**
 * Seeder utama untuk data katalog, pertanyaan pendaftaran, Admin, dua Mitra, dan layanan mereka.
 * Total akun default: 2 Mitra terverifikasi, 0 Customer, 1 Admin.
 * Tidak membuat data dummy chat, ulasan, pesanan, saldo, atau penarikan.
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
        ]);
    }
}
