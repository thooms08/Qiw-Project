<?php

use App\Http\Controllers\AdditionalProofController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\BroadcastController;
use App\Http\Controllers\CatalogController;
use App\Http\Controllers\ChatController;
use App\Http\Controllers\NikController;
use App\Http\Controllers\Partner\AuthPartnerController;
use App\Http\Controllers\Partner\RegistrationController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ProfilePasswordController;
use App\Http\Controllers\ProfilePhotoController;
use App\Http\Controllers\ProfileUsernameController;
use App\Http\Controllers\RegionController;
use App\Http\Controllers\ServiceDetailController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Auth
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
| Profil pengguna
|--------------------------------------------------------------------------
*/
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/profile', [ProfileController::class, 'show'])->name('profile.show');
    Route::patch('/profile/info', [ProfileController::class, 'updateInfo'])->name('profile.info');
    Route::patch('/profile/domicile', [ProfileController::class, 'updateDomicile'])->name('profile.domicile');
    Route::patch('/profile/physical', [ProfileController::class, 'updatePhysical'])->name('profile.physical');

    Route::get('/profile/username/check', [ProfileUsernameController::class, 'check'])->name('profile.username.check');
    Route::patch('/profile/username', [ProfileUsernameController::class, 'update'])->name('profile.username.update');

    Route::patch('/profile/password', [ProfilePasswordController::class, 'update'])->name('profile.password');

    Route::post('/profile/photo', [ProfilePhotoController::class, 'upload'])->name('profile.photo.upload');
    Route::delete('/profile/photo', [ProfilePhotoController::class, 'delete'])->name('profile.photo.delete');

    Route::get('/profile/proofs', [AdditionalProofController::class, 'index'])->name('profile.proofs.index');
    Route::post('/profile/proofs', [AdditionalProofController::class, 'upload'])->name('profile.proofs.upload');
    Route::delete('/profile/proofs/{proofId}', [AdditionalProofController::class, 'destroy'])
        ->whereNumber('proofId')
        ->name('profile.proofs.destroy');

    Route::get('/regions/{level}', [ProfileController::class, 'regions'])
        ->where('level', 'provinces')
        ->name('regions.provinces');
    Route::get('/regions/{level}/{code}', [ProfileController::class, 'regions'])
        ->where('level', 'regencies|districts|villages')
        ->where('code', '[0-9.]+')
        ->name('regions.level');
});

/*
|--------------------------------------------------------------------------
| Penyajian foto profil & bukti via URL signed
|--------------------------------------------------------------------------
*/
Route::get('/profile/photos/{userId}', [ProfilePhotoController::class, 'serve'])
    ->middleware('signed')
    ->whereNumber('userId')
    ->name('profile.photo');

Route::get('/profile/proofs/{proofId}/file', [AdditionalProofController::class, 'serve'])
    ->middleware('signed')
    ->whereNumber('proofId')
    ->name('profile.proof.serve');

/*
|--------------------------------------------------------------------------
| Broadcasting (Pusher)
|--------------------------------------------------------------------------
*/
Route::post('/broadcasting/auth', [BroadcastController::class, 'authenticate'])
    ->middleware('auth:sanctum')
    ->name('broadcasting.auth');

/*
|--------------------------------------------------------------------------
| Register Mitra (wizard) - publik
|--------------------------------------------------------------------------
*/
Route::post('/partner/register', [AuthPartnerController::class, 'register'])->name('partner.register');
Route::get('/nik/check', [NikController::class, 'check'])->name('nik.check');
Route::get('/regions/provinces', [RegionController::class, 'provinces'])->name('regions.provinces.legacy');
Route::get('/regions/regencies/{code}', [RegionController::class, 'regencies'])->where('code', '[0-9.]+')->name('regions.regencies');
Route::get('/regions/districts/{code}', [RegionController::class, 'districts'])->where('code', '[0-9.]+')->name('regions.districts');
Route::get('/regions/villages/{code}', [RegionController::class, 'villages'])->where('code', '[0-9.]+')->name('regions.villages');
Route::get('/partner/service-types', [RegistrationController::class, 'serviceTypes'])->name('partner.registration.serviceTypes');

Route::get('/partner/registration/files/{fileId}', [RegistrationController::class, 'serveFile'])
    ->middleware(['signed', 'auth:sanctum'])
    ->whereNumber('fileId')
    ->name('partner.registration.file');

/*
|--------------------------------------------------------------------------
| Register Mitra (wizard) - terautentikasi
|--------------------------------------------------------------------------
*/
Route::middleware(['auth:sanctum', 'role:partner'])->prefix('partner')->group(function () {
    Route::get('/registration', [RegistrationController::class, 'show'])->name('partner.registration.show');
    Route::post('/registration/step1', [RegistrationController::class, 'saveStep1'])->name('partner.registration.step1');
    Route::post('/registration/step3', [RegistrationController::class, 'saveStep3'])->name('partner.registration.step3');
    Route::post('/registration/step4', [RegistrationController::class, 'saveStep4'])->name('partner.registration.step4');
    Route::post('/registration/step5', [RegistrationController::class, 'saveStep5'])->name('partner.registration.step5');
    Route::post('/registration/files', [RegistrationController::class, 'uploadFile'])->name('partner.registration.upload');
    Route::delete('/registration/files/{fileId}', [RegistrationController::class, 'deleteFile'])
        ->whereNumber('fileId')
        ->name('partner.registration.deleteFile');
    Route::post('/registration/submit', [RegistrationController::class, 'submit'])->name('partner.registration.submit');
    Route::get('/registration/questions', [RegistrationController::class, 'physicalQuestions'])->name('partner.registration.questions');
});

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

Route::get('/chat/messages/{message}/image', [ChatController::class, 'image'])
    ->middleware('signed')
    ->whereNumber('message')
    ->name('chat.image');

/*
|--------------------------------------------------------------------------
| Katalog layanan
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
