<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/**
 * Backfill username dan display_name untuk semua pengguna yang sudah ada.
 * Tidak membuat akun pengguna tambahan.
 * Seeder aman dijalankan berulang (idempoten).
 */
class ProfileSeeder extends Seeder
{
    public function run(): void
    {
        User::whereNull('username')->chunk(100, function ($users) {
            foreach ($users as $user) {
                $base = Str::slug(preg_replace('/[^a-zA-Z0-9 ]/', '', $user->name ?? 'user'), '_');
                $base = strtolower(substr($base ?: 'user', 0, 20));
                $candidate = $base;
                $i = 1;
                while (User::where('username', $candidate)->where('id', '!=', $user->id)->exists()) {
                    $candidate = $base.'_'.$i++;
                }
                $user->update([
                    'username' => $candidate,
                    'display_name' => $user->display_name ?? $user->name,
                ]);
            }
        });

        $this->command?->info('ProfileSeeder: backfill username dan display_name selesai.');
    }
}
