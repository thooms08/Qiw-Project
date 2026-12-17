<?php

use App\Http\Controllers\PublicSharePreviewController;
use Illuminate\Support\Facades\Route;

Route::get('/layanan/{slug}', [PublicSharePreviewController::class, 'show'])
    ->where('slug', '[a-z0-9-]+')
    ->name('services.share-preview');

// Sajikan index.html untuk semua route non-API agar React Router bisa bekerja.
Route::get('/{any}', function () {
    return file_exists(public_path('index.html'))
        ? response()->file(public_path('index.html'))
        : abort(404, 'Frontend belum di-build. Jalankan: npm run build di folder frontend.');
})->where('any', '^(?!api).*$');
