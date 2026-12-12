<?php

namespace Database\Seeders;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

/**
 * Seeder akun Admin dummy untuk pengembangan.
 * Idempoten: hanya membuat akun bila belum ada.
 * JANGAN gunakan kredensial ini di produksi.
 */
class AdminSeeder extends Seeder
{
    public function run(): void
    {
        User::firstOrCreate(
            ['email' => 'admin@qiw.test'],
            [
                'name' => 'Admin QIW',
                'display_name' => 'Admin QIW',
                'email' => 'admin@qiw.test',
                'password' => Hash::make('password'),
                'role' => Role::Admin,
                'email_verified_at' => now(),
            ]
        );
    }
}
