<?php

namespace Database\Seeders;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

/**
 * Akun Admin dummy untuk pengembangan.
 * Idempoten: hanya membuat bila belum ada.
 */
class AdminSeeder extends Seeder
{
    public function run(): void
    {
        User::updateOrCreate(
            ['email' => 'admin@qiw.test'],
            [
                'name' => 'Admin QIW',
                'username' => 'admin_qiw',
                'display_name' => 'Admin QIW',
                'password' => Hash::make('password'),
                'role' => Role::Admin,
                'email_verified_at' => now(),
            ]
        );
    }
}
