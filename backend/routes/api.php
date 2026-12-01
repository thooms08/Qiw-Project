<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\CatalogController;
use App\Http\Controllers\ServiceDetailController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes
|--------------------------------------------------------------------------
*/

Route::prefix('auth')->group(function () {
    Route::post('login', [AuthController::class, 'login'])->name('auth.login');

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('logout', [AuthController::class, 'logout'])->name('auth.logout');
        Route::get('me', [AuthController::class, 'me'])->name('auth.me');
    });
});

/*
|--------------------------------------------------------------------------
| Katalog layanan (sisi customer)
|--------------------------------------------------------------------------
*/
Route::get('/home', [CatalogController::class, 'home'])->name('catalog.home');

Route::get('/catalog', [CatalogController::class, 'index'])->name('catalog.index');

Route::get('/services/{slug}', [ServiceDetailController::class, 'show'])
    ->where('slug', '[a-z0-9-]+')
    ->name('services.show');

Route::get('/services/{slug}/reviews', [ServiceDetailController::class, 'reviews'])
    ->where('slug', '[a-z0-9-]+')
    ->name('services.reviews');
