<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

/**
 * Seeder utama: kategori & jenis layanan dulu (butuh referensi),
 * lalu mitra, lalu layanan + ulasan + customer dummy.
 */
class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call([
            CatalogSeeder::class,
            PartnerSeeder::class,
            ServiceSeeder::class,
            ChatSeeder::class,
            PhysicalQuestionSeeder::class,
        ]);

        $this->call([ProfileSeeder::class]);

        $this->call([OrderSeeder::class]);
        $this->call([WithdrawalSeeder::class]);
        $this->call([AdminSeeder::class]);
        $this->call([AdminDataSeeder::class]);
    }
}
