<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\BroadcastController;
use App\Http\Controllers\CatalogController;
use App\Http\Controllers\ChatController;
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

// Otorisasi private channel Pusher (dipakai Laravel Echo frontend)
Route::post('/broadcasting/auth', [BroadcastController::class, 'authenticate'])
    ->middleware('auth:sanctum')
    ->name('broadcasting.auth');

/*
|--------------------------------------------------------------------------
| Chat realtime (Customer <-> Mitra)
|--------------------------------------------------------------------------
*/
Route::middleware('auth:sanctum')->prefix('chat')->group(function () {
    Route::get('/conversations', [ChatController::class, 'index'])->name('chat.index');
    Route::post('/conversations', [ChatController::class, 'start'])->name('chat.start');
    Route::get('/conversations/{uuid}', [ChatController::class, 'show'])
        ->where('uuid', '[0-9a-f-]{36}')
        ->name('chat.show');
    Route::get('/conversations/{uuid}/messages', [ChatController::class, 'messages'])
        ->where('uuid', '[0-9a-f-]{36}')
        ->name('chat.messages');
    Route::post('/conversations/{uuid}/messages', [ChatController::class, 'sendText'])
        ->where('uuid', '[0-9a-f-]{36}')
        ->name('chat.sendText');
    Route::post('/conversations/{uuid}/images', [ChatController::class, 'sendImage'])
        ->where('uuid', '[0-9a-f-]{36}')
        ->name('chat.sendImage');
    Route::post('/conversations/{uuid}/read', [ChatController::class, 'markRead'])
        ->where('uuid', '[0-9a-f-]{36}')
        ->name('chat.markRead');
    Route::get('/unread-count', [ChatController::class, 'unreadCount'])->name('chat.unreadCount');
});

// Penyajian gambar chat: URL signed sementara.
// <img> tidak bisa mengirim Bearer header, jadi otorisasi dilakukan
// lewat tanda tangan: URL hanya diterbitkan oleh API untuk peserta
// percakapan dan kedaluwarsa dalam 10 menit.
Route::get('/chat/messages/{message}/image', [ChatController::class, 'image'])
    ->middleware('signed')
    ->whereNumber('message')
    ->name('chat.image');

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
