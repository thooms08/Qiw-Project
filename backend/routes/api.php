<?php

use App\Http\Controllers\AdditionalProofController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ProfilePasswordController;
use App\Http\Controllers\ProfilePhotoController;
use App\Http\Controllers\ProfileUsernameController;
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
| Profil pengguna
|--------------------------------------------------------------------------
*/
Route::middleware('auth:sanctum')->group(function () {

    // Profil dasar
    Route::get('/profile', [ProfileController::class, 'show'])->name('profile.show');
    Route::patch('/profile/info', [ProfileController::class, 'updateInfo'])->name('profile.info');
    Route::patch('/profile/domicile', [ProfileController::class, 'updateDomicile'])->name('profile.domicile');
    Route::patch('/profile/physical', [ProfileController::class, 'updatePhysical'])->name('profile.physical');

    // Username
    Route::get('/profile/username/check', [ProfileUsernameController::class, 'check'])->name('profile.username.check');
    Route::patch('/profile/username', [ProfileUsernameController::class, 'update'])->name('profile.username.update');

    // Password
    Route::patch('/profile/password', [ProfilePasswordController::class, 'update'])->name('profile.password');

    // Foto profil
    Route::post('/profile/photo', [ProfilePhotoController::class, 'upload'])->name('profile.photo.upload');
    Route::delete('/profile/photo', [ProfilePhotoController::class, 'delete'])->name('profile.photo.delete');

    // Bukti & sertifikasi tambahan Mitra
    Route::get('/profile/proofs', [AdditionalProofController::class, 'index'])->name('profile.proofs.index');
    Route::post('/profile/proofs', [AdditionalProofController::class, 'upload'])->name('profile.proofs.upload');
    Route::delete('/profile/proofs/{proofId}', [AdditionalProofController::class, 'destroy'])
        ->whereNumber('proofId')
        ->name('profile.proofs.destroy');

    // Data wilayah (dropdown bertingkat)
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
| Penyajian berkas privat (foto profil & bukti) via URL signed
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
