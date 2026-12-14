<?php

use Illuminate\Support\Facades\Schedule;

/*
|--------------------------------------------------------------------------
| Tugas Terjadwal
|--------------------------------------------------------------------------
| Jalankan: php artisan schedule:run (setiap menit via cron)
| Dev: php artisan schedule:work
*/

// Setiap 2 menit: expire order pembayaran yang melewati batas waktu
Schedule::command('orders:expire-payments')->everyTwoMinutes()
    ->withoutOverlapping()
    ->runInBackground();

// Setiap menit: expire order yang Mitra tidak merespons
Schedule::command('orders:expire-responses')->everyMinute()
    ->withoutOverlapping()
    ->runInBackground();

// Setiap menit: selesaikan otomatis order yang Mitra sudah konfirmasi tapi Customer belum upload foto
Schedule::command('orders:auto-complete')->everyMinute()
    ->withoutOverlapping()
    ->runInBackground();

// Setiap 5 menit: coba ulang refund yang masih pending
Schedule::command('orders:retry-refunds')->everyFiveMinutes()
    ->withoutOverlapping()
    ->runInBackground();

// Setiap 3 menit: rekonsiliasi order waiting_payment yang invoice Xendit-nya sudah paid
Schedule::command('orders:reconcile-payments')->everyThreeMinutes()
    ->withoutOverlapping()
    ->runInBackground();
