<?php

use Illuminate\Support\Facades\Route;

// Sajikan index.html untuk semua route non-API agar React Router bisa bekerja.
Route::get('/{any}', function () {
    return file_exists(public_path('index.html'))
        ? response()->file(public_path('index.html'))
        : abort(404, 'Frontend belum di-build. Jalankan: npm run build di folder frontend.');
})->where('any', '^(?!api).*$');
