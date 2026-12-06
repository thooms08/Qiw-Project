<?php

namespace Database\Seeders;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // Akun customer demo
        User::factory()->create([
            'name' => 'Budi Santoso',
            'email' => 'customer@qiw.test',
            'password' => Hash::make('password'),
            'role' => Role::Customer,
        ]);

        // Akun partner demo
        User::factory()->create([
            'name' => 'Warung Pak Eko',
            'email' => 'partner@qiw.test',
            'password' => Hash::make('password'),
            'role' => Role::Partner,
        ]);

        $this->call([ProfileSeeder::class]);
    }
}
